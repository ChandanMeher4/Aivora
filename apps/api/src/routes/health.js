import { Router } from 'express';
import { LIMITS } from '@aivora/shared/protocol';
import { SUPPORTED_LANGUAGES } from '@aivora/shared/emotions';
import { CARTESIA_VOICES } from '@aivora/shared/voices';
import { config } from '../config/env.js';
import { checkXttsHealth } from '../services/xttsClient.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/capabilities', async (_req, res) => {
  const voiceCloneAvailable = config.xtts.enabled ? await checkXttsHealth() : false;

  res.json({
    cloudTtsConfigured: Boolean(config.cartesia.apiKey),
    sttConfigured: Boolean(config.groq.apiKey),
    voiceCloneEnabled: config.xtts.enabled,
    voiceCloneAvailable,
    requiresTicket: config.security.requireTicket,
    maxAudioBytes: LIMITS.MAX_AUDIO_BYTES,
    maxAudioSeconds: LIMITS.MAX_AUDIO_SECONDS,
    languages: SUPPORTED_LANGUAGES,
    voices: CARTESIA_VOICES,
    defaultVoiceId: config.cartesia.voiceId,
  });
});
