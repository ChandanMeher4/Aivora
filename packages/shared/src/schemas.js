import { z } from 'zod';
import { EMOTIONS, SUPPORTED_LANGUAGES } from './emotions.js';
import { LIMITS } from './protocol.js';
import { CARTESIA_VOICES } from './voices.js';

const languageCodes = SUPPORTED_LANGUAGES.map((l) => l.code);
const voiceIds = CARTESIA_VOICES.map((v) => v.id);

export const clamp = (value, min, max) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return min === -1 ? 0 : min;
  return Math.max(min, Math.min(max, n));
};

export const clampVad = (vad) => {
  if (!Array.isArray(vad) || vad.length < 3) {
    return [0, 0, 0];
  }
  return [clamp(vad[0], -1, 1), clamp(vad[1], -1, 1), clamp(vad[2], -1, 1)];
};

const EmotionSchema = z.string().transform((val) => {
  const lower = val.trim().toLowerCase();
  return EMOTIONS.includes(lower) ? lower : 'neutral';
});

export const SegmentSchema = z.object({
  text: z.string().min(1).max(400),
  emotion: EmotionSchema.default('neutral'),
  intensity: z.coerce.number().transform((n) => clamp(n, 0, 1)).default(0.5),
});

export const DirectorOutputSchema = z.object({
  overall_emotion: EmotionSchema.default('neutral'),
  original_vad: z.array(z.coerce.number()).length(3).transform(clampVad).default([0, 0, 0]),
  original_segments: z.array(SegmentSchema).max(LIMITS.MAX_SEGMENTS).default([]),
  enhanced_text: z.string().min(1).max(LIMITS.MAX_ENHANCED_CHARS),
  enhanced_vad: z.array(z.coerce.number()).length(3).transform(clampVad).default([0, 0, 0]),
  enhanced_segments: z.array(SegmentSchema).max(LIMITS.MAX_SEGMENTS).default([]),
  subtext_detected: z.boolean().default(false),
  subtext_reason: z.string().max(400).default(''),
  analysis_report: z.string().max(1200).default('Emotional pacing and emphasis were refined for expressive delivery.'),
});

export const ProsodyHintsSchema = z
  .object({
    rmsMean: z.number().min(0).max(1).optional(),
    rmsPeak: z.number().min(0).max(1).optional(),
    rmsVariance: z.number().min(0).max(1).optional(),
    silenceRatio: z.number().min(0).max(1).optional(),
    wordsPerSecond: z.number().min(0).max(15).optional(),
    durationSec: z.number().min(0).max(LIMITS.MAX_AUDIO_SECONDS + 5).optional(),
  })
  .strict();

export const ClientConfigMessageSchema = z
  .object({
    type: z.literal('config'),
    useVoiceClone: z.boolean().default(false),
    language: z.enum(languageCodes).default('auto'),
    voiceId: z.enum(voiceIds).optional(),
    consentGranted: z.boolean().default(false),
    prosody: ProsodyHintsSchema.optional(),
  })
  .strict();

export const ClientPingMessageSchema = z.object({ type: z.literal('ping') }).strict();
export const ClientCancelMessageSchema = z.object({ type: z.literal('cancel') }).strict();

export const ClientMessageSchema = z.discriminatedUnion('type', [
  ClientConfigMessageSchema,
  ClientPingMessageSchema,
  ClientCancelMessageSchema,
]);

export function extractStageDirections(enhancedText = '') {
  return [...enhancedText.matchAll(/\[([^\]]{1,60})\]/g)]
    .map((m) => m[1].trim())
    .filter(Boolean)
    .slice(0, LIMITS.MAX_STAGE_DIRECTIONS);
}

export function stripStageDirections(enhancedText = '') {
  return enhancedText.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
}

export function normalizeDirectorOutput(raw, fallbackText = '') {
  const safeFallback = (fallbackText || '').slice(0, LIMITS.MAX_ENHANCED_CHARS).trim() || '...';
  const result = DirectorOutputSchema.safeParse(raw);

  if (!result.success) {
    return {
      overall_emotion: 'neutral',
      original_vad: [0, 0, 0],
      original_segments: fallbackText
        ? [{ text: safeFallback.slice(0, 400), emotion: 'neutral', intensity: 0.4 }]
        : [],
      enhanced_text: safeFallback,
      enhanced_vad: [0, 0, 0],
      enhanced_segments: fallbackText
        ? [{ text: safeFallback.slice(0, 400), emotion: 'neutral', intensity: 0.4 }]
        : [],
      stage_directions: extractStageDirections(safeFallback),
      subtext_detected: false,
      subtext_reason: '',
      analysis_report: 'Fallback delivery preserved original phrasing because structured analysis was unavailable.',
    };
  }

  return {
    ...result.data,
    stage_directions: extractStageDirections(result.data.enhanced_text),
  };
}
