import test from 'node:test';
import assert from 'node:assert/strict';
import { sniffAudioFormat, validateAudioBuffer } from '../src/utils/audio.js';
import { ConcurrencySemaphore, SlidingWindowLimiter } from '../src/middleware/rateLimiter.js';
import { ERROR_CODES, WS_EVENTS } from '@aivora/shared/protocol';
import { runPipeline } from '../src/pipeline/runPipeline.js';
import { AppError } from '../src/utils/errors.js';
import { createWsTicket, verifyWsTicket } from '../src/routes/session.js';

test('sniffAudioFormat identifies supported audio headers and rejects junk', () => {
  const wav = Buffer.alloc(32);
  wav.write('RIFF', 0, 'ascii');
  wav.write('WAVE', 8, 'ascii');
  assert.equal(sniffAudioFormat(wav), 'wav');

  const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(sniffAudioFormat(webm), 'webm');

  const ogg = Buffer.from('OggS000000000000');
  assert.equal(sniffAudioFormat(ogg), 'ogg');

  const html = Buffer.from('<html><body>not audio</body></html>');
  assert.equal(sniffAudioFormat(html), null);
});

test('validateAudioBuffer rejects tiny or unsupported buffers', () => {
  assert.throws(
    () => validateAudioBuffer(Buffer.alloc(100)),
    (err) => err instanceof AppError && err.code === ERROR_CODES.INVALID_AUDIO,
  );
  assert.throws(
    () => validateAudioBuffer(Buffer.alloc(1024, 0x41)),
    (err) => err instanceof AppError && err.code === ERROR_CODES.INVALID_AUDIO,
  );
});

test('SlidingWindowLimiter enforces per-minute and per-hour caps', () => {
  const limiter = new SlidingWindowLimiter({ perMin: 2, perHour: 3 });
  assert.equal(limiter.consume('ip1', 1000).allowed, true);
  assert.equal(limiter.consume('ip1', 2000).allowed, true);
  assert.equal(limiter.consume('ip1', 3000).allowed, false);
  // After 61s, minute window clears; 3rd request allowed, 4th blocked by hour cap
  assert.equal(limiter.consume('ip1', 62_000).allowed, true);
  const blocked = limiter.consume('ip1', 63_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.scope, 'hour');
});

test('ConcurrencySemaphore enforces max concurrent jobs', () => {
  const sem = new ConcurrencySemaphore(2);
  assert.equal(sem.tryAcquire(), true);
  assert.equal(sem.tryAcquire(), true);
  assert.equal(sem.tryAcquire(), false);
  sem.release();
  assert.equal(sem.tryAcquire(), true);
});

test('runPipeline emits ordered events and binary PCM chunks', async () => {
  const wav = Buffer.alloc(1024);
  wav.write('RIFF', 0, 'ascii');
  wav.write('WAVE', 8, 'ascii');

  const events = [];
  const chunks = [];

  await runPipeline(
    wav,
    { useVoiceClone: false, language: 'en' },
    {
      onEvent: (e) => events.push(e),
      onPcmChunk: (c) => chunks.push(c),
      deps: {
        probeAudioDuration: async () => 2.5,
        transcodeToWav16k: async () => {},
        transcribeWavFile: async () => 'I am fine.',
        analyzeAndEnhanceDialogue: async () => ({
          overall_emotion: 'sad',
          original_vad: [-0.3, -0.4, -0.2],
          original_segments: [{ text: 'I am fine.', emotion: 'neutral', intensity: 0.3 }],
          enhanced_text: '[sighs] I... I am fine.',
          enhanced_vad: [-0.6, -0.5, -0.5],
          enhanced_segments: [{ text: 'I... I am fine.', emotion: 'sad', intensity: 0.8 }],
          stage_directions: ['sighs'],
          subtext_detected: true,
          subtext_reason: 'Low energy contradicted neutral words.',
          analysis_report: 'Surfaced hidden sadness.',
        }),
        synthesizeWithCartesia: async (_text, { onPcmChunk }) => {
          onPcmChunk(Buffer.alloc(16));
          return { provider: 'cartesia', bytes: 16, sampleRate: 44100 };
        },
      },
    },
  );

  const types = events.map((e) => e.type);
  assert.ok(types.includes(WS_EVENTS.TRANSCRIPT));
  assert.ok(types.includes(WS_EVENTS.DIRECTOR_RESULT));
  assert.ok(types.includes(WS_EVENTS.AUDIO_META));
  assert.equal(types.at(-1), WS_EVENTS.AUDIO_END);
  assert.equal(chunks.length, 1);
});

test('runPipeline rejects empty transcript and requires consent for voice cloning', async () => {
  const wav = Buffer.alloc(1024);
  wav.write('RIFF', 0, 'ascii');
  wav.write('WAVE', 8, 'ascii');

  await assert.rejects(
    () =>
      runPipeline(wav, { useVoiceClone: false }, {
        deps: {
          probeAudioDuration: async () => 1.0,
          transcodeToWav16k: async () => {},
          transcribeWavFile: async () => '   ',
        },
      }),
    (err) => err instanceof AppError && err.code === ERROR_CODES.EMPTY_TRANSCRIPT,
  );

  await assert.rejects(
    () =>
      runPipeline(wav, { useVoiceClone: true, consentGranted: false }, {
        deps: {
          synthesizeWithXtts: async () => ({ provider: 'xtts', bytes: 2, sampleRate: 44100 }),
        },
      }),
    (err) => err instanceof AppError && err.code === ERROR_CODES.CONSENT_REQUIRED,
  );
});

test('createWsTicket and verifyWsTicket enforce signature and expiration', () => {
  const secret = 'test-hmac-secret-12345';
  const validTicket = createWsTicket(60, secret);
  assert.ok(validTicket && validTicket.includes('.'));
  assert.equal(verifyWsTicket(validTicket, { secret, requireTicket: true }), true);
  assert.equal(verifyWsTicket(validTicket, { secret: 'wrong-secret', requireTicket: true }), false);
  assert.equal(verifyWsTicket(`${validTicket}x`, { secret, requireTicket: true }), false);

  const expiredTicket = createWsTicket(-10, secret);
  assert.equal(verifyWsTicket(expiredTicket, { secret, requireTicket: true }), false);
  assert.equal(verifyWsTicket(null, { secret, requireTicket: true }), false);
  assert.equal(verifyWsTicket(null, { secret, requireTicket: false }), true);
});
