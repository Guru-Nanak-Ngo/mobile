/**
 * Minimal WAV helpers. The consultation API (Azure Speech) expects 16 kHz, mono, 16-bit PCM
 * WAV. The microphone stream is asked for exactly that, but hardware may deliver another
 * rate/format, in which case chunks are converted here before upload.
 */

export const TargetSampleRate = 16_000;

type PcmEncoding = 'int16' | 'float32';

type ParsedWav = {
  sampleRate: number;
  channels: number;
  encoding: PcmEncoding;
  /** Byte offset and length of the PCM data. */
  dataOffset: number;
  dataLength: number;
};

const WAVE_FORMAT_PCM = 1;
const WAVE_FORMAT_IEEE_FLOAT = 3;
const WAVE_FORMAT_EXTENSIBLE = 0xfffe;

function readTag(view: DataView, offset: number) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

export function parseWav(bytes: Uint8Array): ParsedWav {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 12 || readTag(view, 0) !== 'RIFF' || readTag(view, 8) !== 'WAVE') {
    throw new Error('Not a WAV file.');
  }

  let format: Omit<ParsedWav, 'dataOffset' | 'dataLength'> | null = null;
  let offset = 12;

  while (offset + 8 <= bytes.byteLength) {
    const tag = readTag(view, offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;

    if (tag === 'fmt ') {
      const formatTag = view.getUint16(body, true);
      const channels = view.getUint16(body + 2, true);
      const sampleRate = view.getUint32(body + 4, true);
      const bitsPerSample = view.getUint16(body + 14, true);
      const isFloat =
        formatTag === WAVE_FORMAT_IEEE_FLOAT || (formatTag === WAVE_FORMAT_EXTENSIBLE && bitsPerSample === 32);

      if (isFloat && bitsPerSample === 32) format = { sampleRate, channels, encoding: 'float32' };
      else if ((formatTag === WAVE_FORMAT_PCM || formatTag === WAVE_FORMAT_EXTENSIBLE) && bitsPerSample === 16)
        format = { sampleRate, channels, encoding: 'int16' };
      else throw new Error(`Unsupported WAV format (tag ${formatTag}, ${bitsPerSample}-bit).`);
    } else if (tag === 'data') {
      if (!format) throw new Error('WAV data chunk before fmt chunk.');
      // A header written while recording may have a 0/oversized length; trust the file size instead.
      const available = bytes.byteLength - body;
      const dataLength = size > 0 && size <= available ? size : available;
      return { ...format, dataOffset: body, dataLength };
    }

    offset = body + size + (size % 2);
  }

  throw new Error('WAV file has no data chunk.');
}

/** Decode interleaved PCM to mono floats in [-1, 1]. */
function toMonoFloat(bytes: Uint8Array, wav: ParsedWav): Float32Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset + wav.dataOffset, wav.dataLength);
  const bytesPerSample = wav.encoding === 'int16' ? 2 : 4;
  const frames = Math.floor(wav.dataLength / (bytesPerSample * wav.channels));
  const mono = new Float32Array(frames);

  for (let frame = 0; frame < frames; frame++) {
    let sum = 0;
    for (let channel = 0; channel < wav.channels; channel++) {
      const position = (frame * wav.channels + channel) * bytesPerSample;
      sum += wav.encoding === 'int16' ? view.getInt16(position, true) / 32768 : view.getFloat32(position, true);
    }
    mono[frame] = sum / wav.channels;
  }
  return mono;
}

/** Linear-interpolation resampler; adequate for speech going to a speech-to-text service. */
function resample(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return samples;
  const length = Math.max(1, Math.round((samples.length * toRate) / fromRate));
  const output = new Float32Array(length);
  const ratio = fromRate / toRate;

  for (let index = 0; index < length; index++) {
    const position = index * ratio;
    const left = Math.floor(position);
    const right = Math.min(left + 1, samples.length - 1);
    const weight = position - left;
    output[index] = samples[left] * (1 - weight) + samples[right] * weight;
  }
  return output;
}

export function encodeWav16(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataLength = samples.length * 2;
  const bytes = new Uint8Array(44 + dataLength);
  const view = new DataView(bytes.buffer);
  const writeTag = (offset: number, tag: string) => {
    for (let index = 0; index < 4; index++) view.setUint8(offset + index, tag.charCodeAt(index));
  };

  writeTag(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeTag(8, 'WAVE');
  writeTag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, WAVE_FORMAT_PCM, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeTag(36, 'data');
  view.setUint32(40, dataLength, true);

  for (let index = 0; index < samples.length; index++) {
    const clamped = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(44 + index * 2, clamped < 0 ? clamped * 32768 : clamped * 32767, true);
  }
  return bytes;
}

/** Convert any 16-bit / float32 PCM WAV into 16 kHz mono 16-bit WAV. */
export function toSpeechWav(bytes: Uint8Array): Uint8Array {
  const wav = parseWav(bytes);
  const mono = toMonoFloat(bytes, wav);
  return encodeWav16(resample(mono, wav.sampleRate, TargetSampleRate), TargetSampleRate);
}

/** Root-mean-square level (0…1) of an int16 PCM buffer, sampling every `stride`-th value. */
export function pcm16Level(buffer: ArrayBuffer, stride = 4): number {
  const samples = new Int16Array(buffer, 0, Math.floor(buffer.byteLength / 2));
  if (samples.length === 0) return 0;
  let sum = 0;
  let count = 0;
  for (let index = 0; index < samples.length; index += stride) {
    const value = samples[index] / 32768;
    sum += value * value;
    count++;
  }
  return Math.sqrt(sum / count);
}
