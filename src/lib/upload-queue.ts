import { ApiError } from '@/lib/api-client';

export type UploadStats = {
  sent: number;
  /** Waiting to send, including the one in flight. */
  pending: number;
  /** Items the server refused (4xx) — kept for a manual `retryNow()`. */
  rejected: number;
  /** Last error, cleared on the next success. */
  lastError: string | null;
};

type QueueItem<T> = { payload: T; attempts: number };

type UploadQueueOptions<T> = {
  send: (payload: T) => Promise<unknown>;
  onChange: (stats: UploadStats) => void;
  /** Called when the server refuses an item (it is moved to the rejected list). */
  onRejected?: (error: ApiError, payload: T) => void;
};

const BASE_RETRY_MS = 2_000;
const MAX_RETRY_MS = 60_000;

/** Errors that won't succeed by retrying the same request. 401 is handled globally by apiRequest. */
function isPermanentFailure(error: unknown): error is ApiError {
  return error instanceof ApiError && [400, 403, 404, 409, 413, 422].includes(error.status);
}

/**
 * Sends items strictly in order, one at a time. Transient failures (offline, 5xx, 429) retry
 * with exponential backoff (2 s, 4 s, 8 s… max 60 s); refused items are set aside so the
 * queue keeps moving.
 */
export class UploadQueue<T> {
  private queue: QueueItem<T>[] = [];
  private rejectedItems: QueueItem<T>[] = [];
  private sending = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  private stats: UploadStats = { sent: 0, pending: 0, rejected: 0, lastError: null };
  private idleWaiters: (() => void)[] = [];

  constructor(private readonly options: UploadQueueOptions<T>) {}

  enqueue(payload: T) {
    if (this.stopped) return;
    this.queue.push({ payload, attempts: 0 });
    this.publish();
    void this.pump();
  }

  /** Re-queue refused items and retry anything waiting on a backoff timer immediately. */
  retryNow() {
    if (this.stopped) return;
    this.queue.unshift(...this.rejectedItems);
    this.rejectedItems = [];
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.publish();
    void this.pump();
  }

  /** Resolves once nothing is pending (refused items don't block), or after `timeoutMs`. */
  waitUntilIdle(timeoutMs: number): Promise<void> {
    if (this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      this.idleWaiters.push(finish);
    });
  }

  /** Stop sending and return every unsent item (pending + refused) so the caller can clean up. */
  dispose(): T[] {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const leftovers = [...this.queue, ...this.rejectedItems].map((item) => item.payload);
    this.queue = [];
    this.rejectedItems = [];
    this.notifyIdle();
    return leftovers;
  }

  private async pump() {
    if (this.sending || this.retryTimer || this.stopped) return;
    const item = this.queue[0];
    if (!item) {
      this.notifyIdle();
      return;
    }

    this.sending = true;
    try {
      await this.options.send(item.payload);
      this.queue.shift();
      this.stats = { ...this.stats, sent: this.stats.sent + 1, lastError: null };
    } catch (error) {
      if (this.stopped) return;
      if (isPermanentFailure(error)) {
        this.queue.shift();
        this.rejectedItems.push(item);
        this.stats = { ...this.stats, lastError: error.message };
        this.options.onRejected?.(error, item.payload);
      } else {
        item.attempts += 1;
        const delay = Math.min(BASE_RETRY_MS * 2 ** (item.attempts - 1), MAX_RETRY_MS);
        this.stats = {
          ...this.stats,
          lastError: error instanceof ApiError ? error.message : 'Upload failed. Retrying…',
        };
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          void this.pump();
        }, delay);
      }
    } finally {
      this.sending = false;
    }

    this.publish();
    if (!this.retryTimer) void this.pump();
  }

  private publish() {
    this.stats = { ...this.stats, pending: this.queue.length, rejected: this.rejectedItems.length };
    this.options.onChange(this.stats);
  }

  private notifyIdle() {
    const waiters = this.idleWaiters;
    this.idleWaiters = [];
    waiters.forEach((resolve) => resolve());
  }
}
