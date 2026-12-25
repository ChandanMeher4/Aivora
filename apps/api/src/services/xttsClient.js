import fs from 'node:fs/promises';
import { AUDIO_SAMPLE_RATE, ERROR_CODES } from '@aivora/shared/protocol';
import { config } from '../config/env.js';
import { AppError, isAbortError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { mergeSignals } from '../utils/retry.js';

const TARGET_BATCH_BYTES = 32 * 1024;

let healthCache = { checkedAt: 0, healthy: false };

export async function checkXttsHealth({ force = false } = {}) {
  if (!config.xtts.enabled) return false;
  const now = Date.now();
  const ttlMs = healthCache.healthy ? 60_000 : 5_000;
  if (!force && now - healthCache.checkedAt < ttlMs) {
    return healthCache.healthy;
  }

  try {
    const res = await fetch(`${config.xtts.url}/health`, {
      // Allow enough time for a serverless CPU gateway to wake from scale-to-zero.
      signal: AbortSignal.timeout(6_000),
      headers: config.xtts.internalToken ? { 'X-Internal-Token': config.xtts.internalToken } : {},
    });
    const data = res.ok ? await res.json().catch(() => null) : null;
    const healthy = Boolean(res.ok && data?.model_loaded);
    healthCache = { checkedAt: now, healthy };
    return healthy;
  } catch {
    healthCache = { checkedAt: now, healthy: false };
    return false;
  }
}

/**
 * Send speaker audio via multipart upload (never local disk paths!) to the XTTS worker.
 */
export async function synthesizeWithXtts(
  cleanText,
  { speakerWavPath, language = 'en', signal, onPcmChunk } = {},
) {
  if (!config.xtts.enabled) {
    throw new AppError(ERROR_CODES.VOICE_CLONE_DISABLED, 'Local voice cloning is disabled on this server.', {
      status: 403,
    });
  }

  const speakerBytes = await fs.readFile(speakerWavPath);
  const form = new FormData();
  form.append('text', cleanText);
  form.append('language', language === 'auto' ? 'en' : language);
  form.append('speaker', new Blob([speakerBytes], { type: 'audio/wav' }), 'speaker.wav');

  const timeoutSignal = AbortSignal.timeout(config.xtts.timeoutMs);
  const headers = {};
  if (config.xtts.internalToken) {
    headers['X-Internal-Token'] = config.xtts.internalToken;
  }

  let response;
  try {
    response = await fetch(`${config.xtts.url}/clone`, {
      method: 'POST',
      headers,
      body: form,
      signal: mergeSignals(signal, timeoutSignal),
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    logger.error({ err: err.message }, 'XTTS request failed');
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Voice clone server is unreachable or timed out.', {
      status: 502,
      cause: err,
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    logger.error({ status: response.status, body: errText.slice(0, 200) }, 'XTTS server error');
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Voice cloning failed on the synthesis worker.', { status: 502 });
  }

  const rawBuffer = Buffer.from(await response.arrayBuffer());
  const usableLen = rawBuffer.length - (rawBuffer.length % 2);
  if (usableLen === 0) {
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Voice cloning returned empty audio.', { status: 502 });
  }

  for (let offset = 0; offset < usableLen; offset += TARGET_BATCH_BYTES) {
    onPcmChunk?.(rawBuffer.subarray(offset, Math.min(offset + TARGET_BATCH_BYTES, usableLen)));
  }

  return { provider: 'xtts', bytes: usableLen, sampleRate: AUDIO_SAMPLE_RATE };
}
