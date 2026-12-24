import fs from 'node:fs/promises';
import { ERROR_CODES, LIMITS } from '@aivora/shared/protocol';
import { config } from '../config/env.js';
import { AppError, isAbortError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { mergeSignals, withRetry } from '../utils/retry.js';

/**
 * Transcribe a 16kHz mono WAV file using Groq Whisper Large v3.
 * Uses native fetch + FormData + Blob (zero axios/form-data dependency).
 */
export async function transcribeWavFile(wavPath, { language = 'auto', signal } = {}) {
  if (!config.groq.apiKey) {
    throw new AppError(ERROR_CODES.STT_FAILED, 'Speech transcription service is not configured.', { status: 503 });
  }

  const start = Date.now();
  const wavBytes = await fs.readFile(wavPath);

  const text = await withRetry(
    async () => {
      const form = new FormData();
      form.append('file', new Blob([wavBytes], { type: 'audio/wav' }), 'audio.wav');
      form.append('model', config.groq.whisperModel);
      if (language && language !== 'auto') {
        form.append('language', language);
      }

      const timeoutSignal = AbortSignal.timeout(config.groq.timeoutMs);
      const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.groq.apiKey}`,
        },
        body: form,
        signal: mergeSignals(signal, timeoutSignal),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        const err = new Error(`Groq Whisper HTTP ${res.status}: ${body.slice(0, 200)}`);
        err.status = res.status;
        throw err;
      }

      const data = await res.json();
      return (data?.text || '').trim().slice(0, LIMITS.MAX_TRANSCRIPT_CHARS);
    },
    { retries: 2, signal },
  ).catch((err) => {
    if (isAbortError(err)) throw err;
    logger.error({ err: err.message, status: err.status }, 'STT request failed');
    throw new AppError(ERROR_CODES.STT_FAILED, 'Speech transcription failed. Please try again.', {
      status: 502,
      cause: err,
    });
  });

  logger.debug({ durationMs: Date.now() - start, chars: text.length, language }, 'STT completed');
  return text;
}
