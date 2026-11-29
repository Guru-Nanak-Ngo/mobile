import { ApiBaseUrl } from '@/constants/api';

/** Every backend response uses this envelope (see backend docs/README.md). */
type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  meta: Record<string, unknown>;
  errors: Record<string, string[]> | null;
};

export class ApiError extends Error {
  /** HTTP status, or 0 when the request never reached the server. */
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  fieldError(field: string): string | undefined {
    return this.fieldErrors[field]?.[0];
  }
}

let unauthorizedHandler: (() => void) | null = null;

/** Called whenever an authenticated request gets a 401 (expired or revoked token). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON-serialisable value, or FormData for multipart uploads (the boundary header is set by fetch). */
  body?: unknown;
  token?: string | null;
};

export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, token }: RequestOptions = {},
): Promise<T> {
  const isMultipart = body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined && !isMultipart) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${ApiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
    });
  } catch (error) {
    // fetch also rejects for client-side problems (e.g. a body it can't encode), which would
    // otherwise look like being offline and be retried forever. Surface them in development.
    if (__DEV__) console.warn(`Request to ${path} failed before a response`, error);
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  let envelope: ApiEnvelope<T> | null = null;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    // Non-JSON body (e.g. a proxy error page); handled below.
  }

  if (!response.ok || !envelope?.success) {
    if (response.status === 401 && token) unauthorizedHandler?.();
    throw new ApiError(
      envelope?.message ?? `Unexpected server response (${response.status}).`,
      response.status,
      envelope?.errors ?? {},
    );
  }

  return envelope.data;
}
