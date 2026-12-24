import { AUDIO_SAMPLE_RATE, ERROR_CODES } from '@aivora/shared/protocol';
import { isValidVoiceId } from '@aivora/shared/voices';
import { config } from '../config/env.js';
import { AppError, isAbortError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { mergeSignals } from '../utils/retry.js';

const EMOTION_CONTROLS = {
  happy: { speed: 'normal', emotion: ['positivity:high', 'curiosity:low'] },
  sad: { speed: 'slowest', emotion: ['sadness:high', 'positivity:lowest'] },
  angry: { speed: 'normal', emotion: ['anger:highest', 'positivity:lowest'] },
  hopeful: { speed: 'slow', emotion: ['positivity:low', 'curiosity:low'] },
  confused: { speed: 'slowest', emotion: ['curiosity:high', 'sadness:low'] },
  confident: { speed: 'slow', emotion: ['positivity:low', 'anger:lowest'] },
  anxious: { speed: 'normal', emotion: ['sadness:high', 'anger:low', 'curiosity:lowest'] },
  excited: { speed: 'fast', emotion: ['positivity:highest', 'curiosity:high'] },
  fearful: { speed: 'slowest', emotion: ['sadness:high', 'anger:lowest'] },
  frustrated: { speed: 'normal', emotion: ['anger:high', 'sadness:low'] },
  melancholic: { speed: 'slowest', emotion: ['sadness:highest', 'positivity:lowest'] },
  neutral: { speed: 'normal', emotion: ['positivity:lowest'] },
};

const TARGET_BATCH_BYTES = 32 * 1024; // 32 KiB even-aligned binary chunks

/**
 * Stream raw pcm_s16le 44.1kHz mono audio from Cartesia SSE API.
 * Emits even-byte-aligned Buffer chunks via onPcmChunk and collects optional word timestamps.
 */
export async function synthesizeWithCartesia(
  cleanText,
  { emotion = 'neutral', language = 'auto', voiceId, signal, onPcmChunk, onTimestamps } = {},
) {
  if (!config.cartesia.apiKey) {
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice synthesis is not configured on this server.', {
      status: 503,
    });
  }

  const resolvedVoiceId = isValidVoiceId(voiceId) ? voiceId : config.cartesia.voiceId;
  const controls = EMOTION_CONTROLS[emotion] || EMOTION_CONTROLS.neutral;
  const timeoutSignal = AbortSignal.timeout(config.cartesia.timeoutMs);

  let response;
  try {
    response = await fetch(config.cartesia.apiUrl, {
      method: 'POST',
      signal: mergeSignals(signal, timeoutSignal),
      headers: {
        Authorization: `Bearer ${config.cartesia.apiKey}`,
        'Cartesia-Version': config.cartesia.apiVersion,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model_id: config.cartesia.modelId,
        transcript: cleanText,
        ...(language && language !== 'auto' ? { language } : {}),
        voice: {
          mode: 'id',
          id: resolvedVoiceId,
          __experimental_controls: {
            speed: controls.speed,
            emotion: controls.emotion,
          },
        },
        output_format: {
          container: 'raw',
          encoding: 'pcm_s16le',
          sample_rate: AUDIO_SAMPLE_RATE,
        },
        add_timestamps: true,
        stream: true,
      }),
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    logger.error({ err: err.message }, 'Cartesia network error');
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice synthesis timed out or failed to connect.', {
      status: 502,
      cause: err,
    });
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    logger.error({ status: response.status, body: errorText.slice(0, 300) }, 'Cartesia API error');
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice synthesis returned an error.', { status: 502 });
  }

  if (!response.body) {
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice synthesis returned an empty stream.', { status: 502 });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = '';
  let pcmRemainder = Buffer.alloc(0);
  let totalBytes = 0;

  const flushEvenBytes = (force = false) => {
    if (pcmRemainder.length === 0) return;
    if (!force && pcmRemainder.length < TARGET_BATCH_BYTES) return;
    const emitLen = pcmRemainder.length - (pcmRemainder.length % 2);
    if (emitLen > 0) {
      onPcmChunk?.(pcmRemainder.subarray(0, emitLen));
      totalBytes += emitLen;
      pcmRemainder = pcmRemainder.subarray(emitLen);
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      sseBuffer += decoder.decode(value, { stream: true });
      const lines = sseBuffer.split(/\r?\n/);
      sseBuffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        let event;
        try {
          event = JSON.parse(payload);
        } catch {
          continue;
        }

        if (event.type === 'error' || event.error) {
          logger.error({ eventError: event.error || event.message }, 'Cartesia SSE error event');
          throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice synthesis failed mid-stream.', { status: 502 });
        }

        if (event.word_timestamps && onTimestamps) {
          onTimestamps(event.word_timestamps);
        }

        if (event.data) {
          const chunk = Buffer.from(event.data, 'base64');
          pcmRemainder = pcmRemainder.length ? Buffer.concat([pcmRemainder, chunk]) : chunk;
          flushEvenBytes(false);
        }
      }
    }
    flushEvenBytes(true);
  } catch (err) {
    if (err instanceof AppError || isAbortError(err)) throw err;
    logger.error({ err: err.message }, 'Cartesia stream read failed');
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice stream was interrupted.', { status: 502, cause: err });
  }

  if (totalBytes === 0) {
    throw new AppError(ERROR_CODES.TTS_FAILED, 'Cloud voice synthesis produced no audio.', { status: 502 });
  }

  return { provider: 'cartesia', bytes: totalBytes, sampleRate: AUDIO_SAMPLE_RATE };
}
