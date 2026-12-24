import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { ERROR_CODES, LIMITS } from '@aivora/shared/protocol';
import { AppError } from './errors.js';

const execFileAsync = promisify(execFile);

/**
 * Detect common audio container signatures by magic bytes.
 * Returns file extension or null when unrecognizable.
 */
export function sniffAudioFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return 'webm';
  }
  // RIFF....WAVE
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE') {
    return 'wav';
  }
  // OggS
  if (buffer.toString('ascii', 0, 4) === 'OggS') {
    return 'ogg';
  }
  // fLaC
  if (buffer.toString('ascii', 0, 4) === 'fLaC') {
    return 'flac';
  }
  // MP3 (ID3 tag or MPEG frame sync)
  if (
    buffer.toString('ascii', 0, 3) === 'ID3' ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return 'mp3';
  }
  // MP4 / M4A (....ftyp)
  if (buffer.toString('ascii', 4, 8) === 'ftyp') {
    return 'm4a';
  }

  return null;
}

export async function withTempDir(fn) {
  const dir = path.join(os.tmpdir(), `aivora-${crypto.randomUUID()}`);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function probeAudioDuration(filePath, signal) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 10_000, maxBuffer: 64 * 1024, signal },
    );
    const duration = Number.parseFloat(stdout.trim());
    return Number.isFinite(duration) ? duration : null;
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    return null;
  }
}

export async function transcodeToWav16k(inputPath, outputPath, signal) {
  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        inputPath,
        '-vn',
        '-ar',
        '16000',
        '-ac',
        '1',
        '-f',
        'wav',
        outputPath,
      ],
      { timeout: 25_000, maxBuffer: 512 * 1024, signal },
    );
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new AppError(ERROR_CODES.INVALID_AUDIO, 'Could not decode this audio file. Please try WAV, MP3, WebM, or M4A.', {
      status: 400,
      cause: err,
    });
  }
}

export function validateAudioBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < LIMITS.MIN_AUDIO_BYTES) {
    throw new AppError(ERROR_CODES.INVALID_AUDIO, 'Audio recording is too short. Please speak for at least a second.', {
      status: 400,
    });
  }
  if (buffer.length > LIMITS.MAX_AUDIO_BYTES) {
    throw new AppError(
      ERROR_CODES.AUDIO_TOO_LARGE,
      `Audio exceeds the ${Math.round(LIMITS.MAX_AUDIO_BYTES / (1024 * 1024))} MB upload limit.`,
      { status: 413 },
    );
  }
  const format = sniffAudioFormat(buffer);
  if (!format) {
    throw new AppError(
      ERROR_CODES.INVALID_AUDIO,
      'Unsupported or corrupted audio format. Please upload WAV, MP3, WebM, OGG, FLAC, or M4A.',
      { status: 400 },
    );
  }
  return format;
}
