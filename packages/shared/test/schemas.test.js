import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampVad,
  normalizeDirectorOutput,
  extractStageDirections,
  stripStageDirections,
  ClientMessageSchema,
} from '../src/schemas.js';
import { encodePcmFrame, decodePcmFrame, PCM_BINARY_TAG } from '../src/protocol.js';
import { DEFAULT_VOICE_ID, isValidVoiceId } from '../src/voices.js';

test('voice allowlist accepts curated IDs and rejects unknown IDs', () => {
  assert.equal(isValidVoiceId(DEFAULT_VOICE_ID), true);
  assert.equal(isValidVoiceId('not-a-real-voice'), false);
  assert.equal(
    ClientMessageSchema.safeParse({ type: 'config', voiceId: DEFAULT_VOICE_ID }).success,
    true,
  );
  assert.equal(
    ClientMessageSchema.safeParse({ type: 'config', voiceId: 'evil-voice-id' }).success,
    false,
  );
});

test('clampVad clamps values and handles invalid inputs', () => {
  assert.deepEqual(clampVad([-2, 0.5, 5]), [-1, 0.5, 1]);
  assert.deepEqual(clampVad([NaN, undefined, 0.2]), [0, 0, 0.2]);
  assert.deepEqual(clampVad(null), [0, 0, 0]);
});

test('normalizeDirectorOutput validates and coerces valid payloads', () => {
  const out = normalizeDirectorOutput({
    overall_emotion: 'ANGRY',
    original_vad: [-0.8, 0.9, 1.5],
    original_segments: [{ text: 'Stop!', emotion: 'unknown_mood', intensity: 2 }],
    enhanced_text: '[leans in] STOP... right now!',
    enhanced_vad: [-0.9, 1.0, 0.9],
    enhanced_segments: [{ text: 'STOP... right now!', emotion: 'angry', intensity: 0.95 }],
    subtext_detected: true,
    subtext_reason: 'Low energy contrasted with sharp words.',
    analysis_report: 'Intensified anger.',
  });

  assert.equal(out.overall_emotion, 'angry');
  assert.deepEqual(out.original_vad, [-0.8, 0.9, 1]);
  assert.equal(out.original_segments[0].emotion, 'neutral');
  assert.equal(out.original_segments[0].intensity, 1);
  assert.deepEqual(out.stage_directions, ['leans in']);
  assert.equal(out.subtext_detected, true);
});

test('normalizeDirectorOutput falls back cleanly on malformed output', () => {
  const out = normalizeDirectorOutput('not-an-object', 'Hello world');
  assert.equal(out.overall_emotion, 'neutral');
  assert.equal(out.enhanced_text, 'Hello world');
  assert.equal(out.subtext_detected, false);
});

test('stage direction extraction and stripping', () => {
  assert.deepEqual(extractStageDirections('[sighs] Wait [nods] okay.'), ['sighs', 'nods']);
  assert.equal(stripStageDirections('[sighs] Wait  [nods] okay.'), 'Wait okay.');
});

test('ClientMessageSchema rejects unexpected keys and invalid language', () => {
  assert.equal(ClientMessageSchema.safeParse({ type: 'ping' }).success, true);
  assert.equal(
    ClientMessageSchema.safeParse({ type: 'config', useVoiceClone: false, language: 'en', consentGranted: false }).success,
    true,
  );
  assert.equal(
    ClientMessageSchema.safeParse({ type: 'config', useVoiceClone: true, extra: 'nope' }).success,
    false,
  );
  assert.equal(
    ClientMessageSchema.safeParse({ type: 'config', language: 'xx' }).success,
    false,
  );
});

test('PCM binary frame encode/decode round-trips raw bytes', () => {
  const sample = new Uint8Array([10, 20, 30, 40]);
  const frame = encodePcmFrame(sample);
  assert.equal(frame[0], PCM_BINARY_TAG);
  assert.deepEqual([...decodePcmFrame(frame)], [10, 20, 30, 40]);
  assert.equal(decodePcmFrame(new Uint8Array([0xff, 1, 2])), null);
});
