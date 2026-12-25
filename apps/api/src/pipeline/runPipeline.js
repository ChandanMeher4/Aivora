import fs from 'node:fs/promises';
import path from 'node:path';
import {
  AUDIO_CHANNELS,
  AUDIO_SAMPLE_RATE,
  ERROR_CODES,
  LIMITS,
  WS_EVENTS,
} from '@aivora/shared/protocol';
import { stripStageDirections } from '@aivora/shared/schemas';
import { config } from '../config/env.js';
import { probeAudioDuration, transcodeToWav16k, validateAudioBuffer, withTempDir } from '../utils/audio.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { transcribeWavFile } from '../services/sttService.js';
import { analyzeAndEnhanceDialogue } from '../services/directorService.js';
import { synthesizeWithCartesia } from '../services/cartesiaService.js';
import { synthesizeWithXtts } from '../services/xttsClient.js';

/**
 * Orchestrate STT -> single-call Director -> TTS with strict temp cleanup & abort support.
 */
export async function runPipeline(
  audioBuffer,
  options = {},
  { onEvent = () => {}, onPcmChunk = () => {}, signal, deps = {} } = {},
) {
  const start = Date.now();
  const {
    useVoiceClone = false,
    language = 'auto',
    voiceId,
    consentGranted = false,
    prosody,
  } = options;

  const sttFn = deps.transcribeWavFile || transcribeWavFile;
  const directorFn = deps.analyzeAndEnhanceDialogue || analyzeAndEnhanceDialogue;
  const cartesiaFn = deps.synthesizeWithCartesia || synthesizeWithCartesia;
  const xttsFn = deps.synthesizeWithXtts || synthesizeWithXtts;
  const validateFn = deps.validateAudioBuffer || validateAudioBuffer;
  const probeFn = deps.probeAudioDuration || probeAudioDuration;
  const transcodeFn = deps.transcodeToWav16k || transcodeToWav16k;

  if (useVoiceClone) {
    if (!config.xtts.enabled && !deps.synthesizeWithXtts) {
      throw new AppError(
        ERROR_CODES.VOICE_CLONE_DISABLED,
        'Voice cloning is disabled on this deployment. Switch to Cloud Voice.',
        { status: 403 },
      );
    }
    if (!consentGranted) {
      throw new AppError(
        ERROR_CODES.CONSENT_REQUIRED,
        'Please confirm voice-cloning consent before synthesizing a cloned voice.',
        { status: 400 },
      );
    }
  }

  const ext = validateFn(audioBuffer);

  return withTempDir(async (tempDir) => {
    const inputPath = path.join(tempDir, `input.${ext}`);
    const wavPath = path.join(tempDir, 'normalized.wav');
    await fs.writeFile(inputPath, audioBuffer);

    const durationSec = await probeFn(inputPath, signal);
    if (durationSec !== null && durationSec > LIMITS.MAX_AUDIO_SECONDS) {
      throw new AppError(
        ERROR_CODES.AUDIO_TOO_LONG,
        `Audio is ${Math.round(durationSec)}s long. Maximum allowed is ${LIMITS.MAX_AUDIO_SECONDS}s.`,
        { status: 400 },
      );
    }

    onEvent({ type: WS_EVENTS.STATUS, stage: 'stt', message: 'Transcribing your voice…' });
    await transcodeFn(inputPath, wavPath, signal);

    const transcript = await sttFn(wavPath, { language, signal });
    if (!transcript || !transcript.trim()) {
      throw new AppError(
        ERROR_CODES.EMPTY_TRANSCRIPT,
        'No speech was detected in the recording. Please speak clearly and try again.',
        { status: 400 },
      );
    }

    onEvent({ type: WS_EVENTS.TRANSCRIPT, text: transcript });
    onEvent({ type: WS_EVENTS.STATUS, stage: 'director', message: 'Analyzing emotion & crafting direction…' });

    const director = await directorFn(transcript, { prosody, language, signal });
    onEvent({ type: WS_EVENTS.DIRECTOR_RESULT, ...director });

    const cleanText = stripStageDirections(director.enhanced_text) || transcript;
    const provider = useVoiceClone ? 'xtts' : 'cartesia';

    onEvent({
      type: WS_EVENTS.TTS_PROGRESS,
      provider,
      message: useVoiceClone
        ? 'Cloning voice with XTTS v2… (first run may take ~25s to warm up the GPU)'
        : 'Synthesizing expressive voice with Cartesia…',
    });

    const wordTimestamps = { words: [], start: [], end: [] };
    onEvent({
      type: WS_EVENTS.AUDIO_META,
      sampleRate: AUDIO_SAMPLE_RATE,
      channels: AUDIO_CHANNELS,
      encoding: 'pcm_s16le',
      provider,
    });

    const ttsResult = useVoiceClone
      ? await xttsFn(cleanText, {
          speakerWavPath: wavPath,
          language,
          signal,
          onPcmChunk,
        })
      : await cartesiaFn(cleanText, {
          emotion: director.overall_emotion,
          language,
          voiceId,
          signal,
          onPcmChunk,
          onTimestamps: (ts) => {
            if (Array.isArray(ts?.words)) wordTimestamps.words.push(...ts.words);
            if (Array.isArray(ts?.start)) wordTimestamps.start.push(...ts.start);
            if (Array.isArray(ts?.end)) wordTimestamps.end.push(...ts.end);
          },
        });

    const latencyMs = Date.now() - start;
    onEvent({
      type: WS_EVENTS.AUDIO_END,
      provider: ttsResult.provider,
      bytes: ttsResult.bytes,
      latencyMs,
      timestamps: wordTimestamps.words.length > 0 ? wordTimestamps : null,
    });

    logger.info({ latencyMs, provider: ttsResult.provider, bytes: ttsResult.bytes, emotion: director.overall_emotion }, 'Pipeline completed');
    return { transcript, director, provider: ttsResult.provider, latencyMs };
  });
}
