import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/context/session';
import { deleteFileQuietly, useChunkedRecorder, type RecordedChunk } from '@/hooks/use-chunked-recorder';
import { ApiError } from '@/lib/api-client';
import {
  confirmConsent,
  getConsultation,
  pauseConsultation,
  regenerateDraft,
  resumeConsultation,
  stopConsultation,
  uploadAudioChunk,
  type Consultation,
  type ConsultationLanguage,
} from '@/lib/consultations-api';
import { UploadQueue, type UploadStats } from '@/lib/upload-queue';

type QueuedChunk = RecordedChunk & { sequence: number };

export type TranscriptLine = { sequence: number; text: string };

export type BusyAction = 'consent' | 'mic' | 'pause' | 'resume' | 'stop' | 'draft';

const POLL_MS = 3_000;
const PAUSE_FLUSH_MS = 15_000;
const STOP_FLUSH_MS = 30_000;
const EMPTY_STATS: UploadStats = { sent: 0, pending: 0, rejected: 0, lastError: null };

function message(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Drives one consultation from the "Take Notes" screen: consent → stream 10 s WAV chunks to
 * POST /consultations/{id}/audio (the API transcribes them) → pause/resume → stop → poll
 * while the AI drafts the notes. Audio files are deleted as soon as the server accepts them.
 */
export function useConsultationSession(consultationId: string) {
  const { session } = useSession();
  const token = session.status === 'signed-in' ? session.token : null;
  const recorder = useChunkedRecorder();

  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyAction | null>(null);
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [uploads, setUploads] = useState<UploadStats>(EMPTY_STATS);
  const [stopBlocked, setStopBlocked] = useState(false);
  const [timing, setTiming] = useState<{ accumulatedMs: number; since: number | null }>({
    accumulatedMs: 0,
    since: null,
  });

  const queue = useRef<UploadQueue<QueuedChunk> | null>(null);
  const statsRef = useRef<UploadStats>(EMPTY_STATS);
  const nextSequence = useRef(0);
  const micOn = useRef(false);

  function mergeLines(incoming: TranscriptLine[]) {
    const filled = incoming.filter((line) => line.text.trim());
    if (filled.length === 0) return;
    setLines((current) => {
      const bySequence = new Map(current.map((line) => [line.sequence, line]));
      filled.forEach((line) => bySequence.set(line.sequence, line));
      return [...bySequence.values()].sort((a, b) => a.sequence - b.sequence);
    });
  }

  function apply(next: Consultation) {
    setConsultation(next);
    if (next.transcript) mergeLines(next.transcript.segments);
    if (next.next_sequence !== undefined) {
      nextSequence.current = Math.max(nextSequence.current, next.next_sequence);
    }
  }

  async function refresh() {
    if (!token) return;
    try {
      apply(await getConsultation(consultationId, token));
    } catch {
      // Keep showing the last known state; the next action will surface the error.
    }
  }

  function startClock() {
    setTiming((current) => ({ ...current, since: Date.now() }));
  }

  function stopClock() {
    setTiming((current) =>
      current.since === null
        ? current
        : { accumulatedMs: current.accumulatedMs + Date.now() - current.since, since: null },
    );
  }

  async function stopMic() {
    micOn.current = false;
    stopClock();
    await recorder.stop();
  }

  function getQueue() {
    if (queue.current || !token) return queue.current;
    queue.current = new UploadQueue<QueuedChunk>({
      send: async (chunk) => {
        const result = await uploadAudioChunk(consultationId, chunk, token);
        deleteFileQuietly(chunk.uri);
        mergeLines([{ sequence: result.sequence, text: result.text }]);
      },
      onChange: (stats) => {
        statsRef.current = stats;
        setUploads(stats);
      },
      onRejected: (error) => {
        // 422 here means the session can't take audio (paused, stopped, no consent, AI off,
        // bad format). Stop the mic, show why, and sync the status.
        if (error.status === 422 && micOn.current) void stopMic();
        setActionError(error.message);
        void refresh();
      },
    });
    return queue.current;
  }

  async function startMic() {
    if (!token || micOn.current) return;
    setBusy('mic');
    setActionError(null);
    setNotice(null);
    try {
      const fresh = await getConsultation(consultationId, token);
      apply(fresh);
      if (fresh.status !== 'recording') {
        setActionError('This consultation is not recording right now.');
        return;
      }
      const uploader = getQueue();
      await recorder.start((chunk) => {
        const sequence = nextSequence.current;
        nextSequence.current += 1;
        uploader?.enqueue({ ...chunk, sequence });
      });
      micOn.current = true;
      startClock();
      // Anything refused while paused can go now that we're recording again.
      uploader?.retryNow();
    } catch (error) {
      setActionError(message(error, 'Could not start the microphone.'));
    } finally {
      setBusy(null);
    }
  }

  async function consent(language: ConsultationLanguage) {
    if (!token) return;
    setBusy('consent');
    setActionError(null);
    try {
      apply(await confirmConsent(consultationId, language, token));
    } catch (error) {
      setActionError(message(error, 'Could not record consent.'));
      setBusy(null);
      return;
    }
    setBusy(null);
    await startMic();
  }

  async function pause(reason: string | null = null) {
    if (!token) return;
    setBusy('pause');
    setActionError(null);
    try {
      await stopMic();
      // Audio is refused once the server is paused, so send what was recorded first.
      await queue.current?.waitUntilIdle(PAUSE_FLUSH_MS);
      apply(await pauseConsultation(consultationId, token));
      setNotice(reason);
    } catch (error) {
      setActionError(message(error, 'Could not pause.'));
      void refresh();
    } finally {
      setBusy(null);
    }
  }

  async function resume() {
    if (!token) return;
    setBusy('resume');
    setActionError(null);
    setNotice(null);
    try {
      apply(await resumeConsultation(consultationId, token));
    } catch (error) {
      setActionError(message(error, 'Could not resume.'));
      setBusy(null);
      return;
    }
    setBusy(null);
    await startMic();
  }

  /** Flush every chunk, then stop so the AI drafts from the complete transcript. */
  async function stop(force = false) {
    if (!token) return;
    setBusy('stop');
    setActionError(null);
    setStopBlocked(false);
    try {
      await stopMic();
      await queue.current?.waitUntilIdle(STOP_FLUSH_MS);
      const unsent = statsRef.current.pending + statsRef.current.rejected;
      if (unsent > 0 && !force) {
        setStopBlocked(true);
        setNotice(
          `${unsent} audio chunk(s) haven't uploaded yet. Wait for them, or stop anyway and lose that part of the conversation.`,
        );
        return;
      }
      setNotice(null);
      apply(await stopConsultation(consultationId, token));
    } catch (error) {
      setActionError(message(error, 'Could not stop the consultation.'));
      void refresh();
    } finally {
      setBusy(null);
    }
  }

  async function regenerate() {
    if (!token) return;
    setBusy('draft');
    setActionError(null);
    try {
      apply(await regenerateDraft(consultationId, token));
    } catch (error) {
      setActionError(message(error, 'Could not request a new draft.'));
    } finally {
      setBusy(null);
    }
  }

  function retryUploads() {
    queue.current?.retryNow();
  }

  /** Leave without waiting: stop the mic and drop unsent audio (the session stays open on the server). */
  async function abandon() {
    await stopMic().catch(() => {});
    queue.current?.dispose().forEach((chunk) => deleteFileQuietly(chunk.uri));
    queue.current = null;
  }

  const onConsultationLoaded = useEffectEvent((result: Consultation) => apply(result));
  const onAppBackgrounded = useEffectEvent(() => {
    if (micOn.current) void pause('Paused because the app left the screen. Tap Resume to continue.');
  });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getConsultation(consultationId, token)
      .then((result) => {
        if (!cancelled) onConsultationLoaded(result);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error instanceof ApiError ? error.message : 'Could not load the consultation.');
      });
    return () => {
      cancelled = true;
    };
  }, [consultationId, token]);

  const status = consultation?.status;

  // The AI draft is written after /stop returns; poll until it's ready or failed.
  useEffect(() => {
    if (status !== 'processing' || !token) return;
    const id = setInterval(() => {
      getConsultation(consultationId, token)
        .then((result) => onConsultationLoaded(result))
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(id);
  }, [status, consultationId, token]);

  // The OS stops the microphone in the background, so pause on the server too.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') onAppBackgrounded();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    return () => {
      queue.current?.dispose().forEach((chunk) => deleteFileQuietly(chunk.uri));
    };
  }, []);

  return {
    isSupported: recorder.isSupported,
    consultation,
    loadError,
    actionError: actionError ?? recorder.error,
    notice,
    busy,
    lines,
    uploads,
    unsent: uploads.pending + uploads.rejected,
    stopBlocked,
    micOn: recorder.isRecording,
    level: recorder.level,
    timing,
    consent,
    startMic,
    pause: () => pause(null),
    resume,
    stop: () => stop(false),
    forceStop: () => stop(true),
    regenerate,
    retryUploads,
    abandon,
  };
}
