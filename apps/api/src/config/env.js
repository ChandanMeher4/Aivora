import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { DEFAULT_VOICE_ID } from '@aivora/shared/voices';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config(); // Also respect process.cwd()/.env if present (never overrides already-set vars)

const boolFromEnv = (defaultVal = false) =>
  z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return defaultVal;
      return v === 'true' || v === '1';
    });

const intFromEnv = (defaultVal, min = 0) =>
  z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return defaultVal;
      const n = Number.parseInt(v, 10);
      return Number.isFinite(n) && n >= min ? n : defaultVal;
    });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: intFromEnv(8080, 1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  TRUST_PROXY: intFromEnv(0, 0),
  ALLOWED_ORIGINS: z
    .string()
    .optional()
    .transform((v) => {
      if (!v) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
      return v
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean);
    }),

  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_WHISPER_MODEL: z.string().default('whisper-large-v3'),
  LLM_MODEL: z.string().default('openai/gpt-oss-120b'),
  LLM_MAX_TOKENS: intFromEnv(1500, 100),
  LLM_TEMPERATURE: z
    .string()
    .optional()
    .transform((v) => {
      const n = Number.parseFloat(v ?? '0.6');
      return Number.isFinite(n) ? Math.max(0, Math.min(2, n)) : 0.6;
    }),

  CARTESIA_API_KEY: z.string().optional().default(''),
  CARTESIA_VOICE_ID: z.string().default(DEFAULT_VOICE_ID),
  CARTESIA_MODEL_ID: z.string().default('sonic-latest'),

  ENABLE_VOICE_CLONE: boolFromEnv(false),
  XTTS_SERVICE_URL: z.string().url().default('http://127.0.0.1:5000'),
  XTTS_INTERNAL_TOKEN: z.string().optional().default(''),
  XTTS_TIMEOUT_MS: intFromEnv(180_000, 5_000),

  MAX_WS_PER_IP: intFromEnv(5, 1),
  MAX_CONCURRENT_JOBS: intFromEnv(8, 1),
  RATE_LIMIT_JOBS_PER_MIN: intFromEnv(6, 1),
  RATE_LIMIT_JOBS_PER_HOUR: intFromEnv(40, 1),
  WS_PING_INTERVAL_MS: intFromEnv(25_000, 5_000),
  WS_IDLE_TIMEOUT_MS: intFromEnv(300_000, 30_000),

  TURNSTILE_SECRET_KEY: z.string().optional().default(''),
  SESSION_SECRET: z.string().optional().default(''),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`);
}

const env = parsed.data;

export const config = {
  env: env.NODE_ENV,
  isProd: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  logLevel: env.LOG_LEVEL || (env.NODE_ENV === 'production' ? 'info' : 'debug'),
  trustProxy: env.TRUST_PROXY,
  allowedOrigins: env.ALLOWED_ORIGINS,

  groq: {
    apiKey: env.GROQ_API_KEY,
    whisperModel: env.GROQ_WHISPER_MODEL,
    llmModel: env.LLM_MODEL,
    maxTokens: env.LLM_MAX_TOKENS,
    temperature: env.LLM_TEMPERATURE,
    timeoutMs: 30_000,
  },

  cartesia: {
    apiKey: env.CARTESIA_API_KEY,
    voiceId: env.CARTESIA_VOICE_ID,
    modelId: env.CARTESIA_MODEL_ID,
    apiUrl: 'https://api.cartesia.ai/tts/sse',
    apiVersion: '2024-06-10',
    timeoutMs: 45_000,
  },

  xtts: {
    enabled: env.ENABLE_VOICE_CLONE,
    url: env.XTTS_SERVICE_URL.replace(/\/+$/, ''),
    internalToken: env.XTTS_INTERNAL_TOKEN,
    timeoutMs: env.XTTS_TIMEOUT_MS,
  },

  limits: {
    maxWsPerIp: env.MAX_WS_PER_IP,
    maxConcurrentJobs: env.MAX_CONCURRENT_JOBS,
    jobsPerMin: env.RATE_LIMIT_JOBS_PER_MIN,
    jobsPerHour: env.RATE_LIMIT_JOBS_PER_HOUR,
    wsPingIntervalMs: env.WS_PING_INTERVAL_MS,
    wsIdleTimeoutMs: env.WS_IDLE_TIMEOUT_MS,
  },

  security: {
    turnstileSecret: env.TURNSTILE_SECRET_KEY,
    sessionSecret: env.SESSION_SECRET,
    requireTicket: Boolean(env.TURNSTILE_SECRET_KEY && env.SESSION_SECRET),
  },
};

export function assertStartupSecrets(logger) {
  if (config.isTest) return;

  if (!config.groq.apiKey) {
    logger.error('GROQ_API_KEY is missing. STT and Director LLM requests will fail.');
    if (config.isProd) {
      throw new Error('GROQ_API_KEY is required in production');
    }
  }

  if (!config.cartesia.apiKey && !config.xtts.enabled) {
    logger.warn('Neither CARTESIA_API_KEY nor ENABLE_VOICE_CLONE=true is configured; TTS will fail.');
  }

  if (config.isProd && config.allowedOrigins.every((o) => o.includes('localhost') || o.includes('127.0.0.1'))) {
    logger.warn('ALLOWED_ORIGINS only lists localhost in production! Set your public frontend origin.');
  }
}
