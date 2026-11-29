import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
  type AudioStreamBuffer,
  type AudioStreamFileRecordingResult,
} from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';

import { TargetSampleRate, pcm16Level, toSpeechWav } from '@/lib/audio/wav';

export type RecordedChunk = { uri: string; durationMs: number };

/** Chunk length the backend recommends (≈10 s ≈ 320 KB at 16 kHz mono 16-bit; the cap is 1 MB). */
const CHUNK_MS = 10_000;
/** Tails shorter than this (e.g. right after a rotation) aren't worth uploading. */
const MIN_CHUNK_MS = 300;
const LEVEL_UPDATE_MS = 200;

export class RecorderError extends Error {}

export function deleteFileQuietly(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Cache files are cleaned up by the OS eventually.
  }
}

/** Android's AudioStream reports `file:/data/...` (Java URI form); use the standard `file:///` form. */
function toFileUri(uri: string) {
  return uri.replace(/^file:\/*/, 'file:///');
}

/** Makes sure the chunk is 16 kHz mono 16-bit WAV, converting the file if the hardware differed. */
async function normalizeChunk(result: AudioStreamFileRecordingResult, index: number): Promise<string> {
  const uri = toFileUri(result.uri);
  if (result.sampleRate === TargetSampleRate && result.channels === 1 && result.encoding === 'int16') {
    return uri;
  }
  const source = new File(uri);
  const converted = toSpeechWav(await source.bytes());
  const target = new File(Paths.cache, `consultation-chunk-${Date.now()}-${index}.wav`);
  target.create({ overwrite: true });
  target.write(converted);
  deleteFileQuietly(uri);
  return target.uri;
}

/**
 * Records the microphone as a continuous PCM stream and writes it to WAV files that are
 * rotated every ~10 s. Each finished file is handed to `onChunk` in order. The stream
 * keeps running across rotations, so almost no audio is lost between chunks.
 */
export function useChunkedRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const lastLevelAt = useRef(0);
  const onChunkRef = useRef<((chunk: RecordedChunk) => void) | null>(null);
  const rotateTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const operations = useRef<Promise<void>>(Promise.resolve());
  const active = useRef(false);
  const chunkIndex = useRef(0);

  const { stream } = useAudioStream({
    sampleRate: TargetSampleRate,
    channels: 1,
    encoding: 'int16',
    onBuffer: (buffer: AudioStreamBuffer) => {
      const now = Date.now();
      if (now - lastLevelAt.current < LEVEL_UPDATE_MS) return;
      lastLevelAt.current = now;
      // Speech RMS rarely exceeds ~0.3; scale so normal talking fills most of the meter.
      setLevel(Math.min(1, pcm16Level(buffer.data) * 4));
    },
  });

  /** Serialises start/rotate/stop so file recordings never overlap. */
  function serial(operation: () => Promise<void>) {
    const next = operations.current.then(operation);
    operations.current = next.catch(() => {});
    return next;
  }

  async function emit(result: AudioStreamFileRecordingResult) {
    const durationMs = result.duration * 1000;
    if (durationMs < MIN_CHUNK_MS) {
      deleteFileQuietly(toFileUri(result.uri));
      return;
    }
    chunkIndex.current += 1;
    const uri = await normalizeChunk(result, chunkIndex.current);
    onChunkRef.current?.({ uri, durationMs });
  }

  async function rotate() {
    if (!active.current || !stream) return;
    const finished = await stream.stopFileRecordingAsync();
    await stream.startFileRecordingAsync({ format: 'wav' });
    await emit(finished);
  }

  async function start(onChunk: (chunk: RecordedChunk) => void) {
    if (!stream) throw new RecorderError('Audio recording is not supported on this platform.');
    if (active.current) return;

    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      throw new RecorderError('Microphone access is needed. Enable it for this app in Settings.');
    }

    onChunkRef.current = onChunk;
    setError(null);
    await serial(async () => {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await stream.start();
      await stream.startFileRecordingAsync({ format: 'wav' });
      active.current = true;
    });
    setIsRecording(true);

    rotateTimer.current = setInterval(() => {
      serial(rotate).catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Recording failed.');
      });
    }, CHUNK_MS);
  }

  /** Stops the mic and emits the final partial chunk. Safe to call when not recording. */
  async function stop() {
    if (rotateTimer.current) clearInterval(rotateTimer.current);
    rotateTimer.current = null;

    await serial(async () => {
      if (!active.current || !stream) return;
      active.current = false;
      try {
        const finished = await stream.stopFileRecordingAsync();
        await emit(finished);
      } finally {
        stream.stop();
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      }
    });
    setIsRecording(false);
    setLevel(0);
  }

  useEffect(() => {
    return () => {
      if (rotateTimer.current) clearInterval(rotateTimer.current);
      if (active.current) {
        active.current = false;
        stream?.stop();
      }
    };
  }, [stream]);

  return { isSupported: stream !== null, isRecording, level, error, start, stop };
}
