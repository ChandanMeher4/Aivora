/**
 * Merge arbitrary-sized Uint8Array PCM chunks safely without odd-byte Int16Array crashes.
 */
export function mergePcmChunksToInt16(chunks) {
  const totalBytes = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const evenBytes = totalBytes - (totalBytes % 2);
  if (evenBytes === 0) return new Int16Array(0);

  const mergedBytes = new Uint8Array(evenBytes);
  let writeOffset = 0;
  for (const chunk of chunks) {
    const remaining = evenBytes - writeOffset;
    if (remaining <= 0) break;
    const take = Math.min(chunk.byteLength, remaining);
    mergedBytes.set(chunk.subarray(0, take), writeOffset);
    writeOffset += take;
  }

  return new Int16Array(mergedBytes.buffer, mergedBytes.byteOffset, evenBytes / 2);
}

/**
 * Convert Int16 PCM to Float32 with gentle peak normalization (-1 dBFS target)
 * and soft saturation limiter — avoids harsh 2x hard clipping.
 */
export function pcmInt16ToNormalizedFloat32(int16, { targetPeak = 0.89, maxGain = 2.2 } = {}) {
  const len = int16.length;
  const out = new Float32Array(len);
  if (len === 0) return out;

  let peak = 0;
  for (let i = 0; i < len; i++) {
    const s = int16[i] / 32768;
    out[i] = s;
    const abs = Math.abs(s);
    if (abs > peak) peak = abs;
  }

  if (peak < 1e-4) return out;

  const gain = Math.min(maxGain, targetPeak / peak);
  for (let i = 0; i < len; i++) {
    const x = out[i] * gain;
    out[i] = Math.abs(x) > 0.95 ? Math.tanh(x) : x;
  }
  return out;
}

export function float32ToWav(float32Array, sampleRate = 44100) {
  const buffer = new ArrayBuffer(44 + float32Array.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + float32Array.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, float32Array.length * 2, true);

  let offset = 44;
  for (let i = 0; i < float32Array.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Downsample Float32 samples into normalized [0.06, 1] peak bars for waveform display.
 */
export function computePeaksFromSamples(samples, barCount = 72) {
  if (!samples || samples.length === 0 || barCount <= 0) return [];
  const blockSize = Math.max(1, Math.floor(samples.length / barCount));
  const raw = new Float32Array(barCount);
  let maxPeak = 0;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = i === barCount - 1 ? samples.length : Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(samples[j]);
      if (v > peak) peak = v;
    }
    raw[i] = peak;
    if (peak > maxPeak) maxPeak = peak;
  }

  const denom = maxPeak > 1e-4 ? maxPeak : 1;
  return Array.from(raw, (v) => Math.max(0.08, Number((v / denom).toFixed(3))));
}

/**
 * Decode an uploaded/recorded audio Blob once to extract BOTH prosody hints
 * and real waveform peak bars — avoids duplicate AudioContext decodes.
 */
export async function analyzeAudioBlob(blob, barCount = 72) {
  if (typeof window === 'undefined') {
    return { prosody: undefined, peaks: [], durationSec: 0 };
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    return { prosody: undefined, peaks: [], durationSec: 0 };
  }

  const ctx = new Ctx();
  try {
    const arr = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arr);
    const channel = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const frameSize = Math.max(1, Math.floor(sr * 0.05));

    let sumRms = 0;
    let peak = 0;
    let silentFrames = 0;
    const rmsValues = [];

    for (let i = 0; i < channel.length; i += frameSize) {
      const end = Math.min(channel.length, i + frameSize);
      let sq = 0;
      for (let j = i; j < end; j++) {
        const s = channel[j];
        sq += s * s;
        const abs = Math.abs(s);
        if (abs > peak) peak = abs;
      }
      const rms = Math.sqrt(sq / Math.max(1, end - i));
      rmsValues.push(rms);
      sumRms += rms;
      if (rms < 0.015) silentFrames += 1;
    }

    const n = Math.max(1, rmsValues.length);
    const mean = sumRms / n;
    let variance = 0;
    for (const r of rmsValues) variance += (r - mean) ** 2;
    variance /= n;

    const round = (v) => Math.max(0, Math.min(1, Number(v.toFixed(4))));
    const durationSec = Number(Math.max(0, audioBuffer.duration).toFixed(2));

    return {
      durationSec,
      peaks: computePeaksFromSamples(channel, barCount),
      prosody: {
        rmsMean: round(mean),
        rmsPeak: round(peak),
        rmsVariance: round(Math.sqrt(variance)),
        silenceRatio: round(silentFrames / n),
        durationSec: Math.min(65, durationSec),
      },
    };
  } catch {
    return { prosody: undefined, peaks: [], durationSec: 0 };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function formatDuration(seconds) {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimecode(seconds) {
  const total = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const frames = Math.floor((total % 1) * 24);
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const SUPPORTED_AUDIO_EXTENSIONS = ['wav', 'mp3', 'mpeg', 'webm', 'mp4', 'm4a', 'ogg', 'flac'];

export function isSupportedAudioFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('audio/')) return true;
  const ext = String(file.name || '').split('.').pop()?.toLowerCase();
  return Boolean(ext && SUPPORTED_AUDIO_EXTENSIONS.includes(ext));
}

export const EMOTION_MARKER_COLORS = {
  happy: 'var(--emo-happy)',
  sad: 'var(--emo-sad)',
  angry: 'var(--emo-angry)',
  fearful: 'var(--emo-fearful)',
  neutral: 'var(--emo-neutral)',
  excited: 'var(--emo-excited)',
  frustrated: 'var(--emo-frustrated)',
  melancholic: 'var(--emo-melancholic)',
  hopeful: 'var(--emo-hopeful)',
  anxious: 'var(--emo-anxious)',
  confident: 'var(--emo-confident)',
  confused: 'var(--emo-confused)',
};
