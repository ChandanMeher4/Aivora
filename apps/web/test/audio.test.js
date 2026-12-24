import test from 'node:test';
import assert from 'node:assert/strict';
import { mergePcmChunksToInt16, pcmInt16ToNormalizedFloat32, float32ToWav } from '../src/lib/audio.js';
import { buildLipSyncTimeline } from '../src/lib/lipSync.js';

test('mergePcmChunksToInt16 safely handles odd-byte chunk boundaries', () => {
  // Two samples (0x0102 = 258, 0x0304 = 772) split awkwardly across 3 chunks: 1 byte, 2 bytes, 1 byte
  const c1 = new Uint8Array([0x02]);
  const c2 = new Uint8Array([0x01, 0x04]);
  const c3 = new Uint8Array([0x03]);
  const pcm = mergePcmChunksToInt16([c1, c2, c3]);
  assert.equal(pcm.length, 2);
  assert.equal(pcm[0], 0x0102);
  assert.equal(pcm[1], 0x0304);
});

test('mergePcmChunksToInt16 drops single trailing orphan byte without crashing', () => {
  const pcm = mergePcmChunksToInt16([new Uint8Array([1, 0, 99])]);
  assert.equal(pcm.length, 1);
  assert.equal(pcm[0], 1);
});

test('pcmInt16ToNormalizedFloat32 boosts quiet audio without harsh clipping', () => {
  const quiet = new Int16Array([3276, -3276]); // ~0.1 peak
  const norm = pcmInt16ToNormalizedFloat32(quiet, { targetPeak: 0.89, maxGain: 2.2 });
  assert.ok(norm[0] > 0.21 && norm[0] < 0.23);

  const loud = new Int16Array([32767, -32768]);
  const normLoud = pcmInt16ToNormalizedFloat32(loud, { targetPeak: 0.89, maxGain: 2.2 });
  assert.ok(Math.abs(normLoud[0]) <= 1.0);
  assert.ok(Math.abs(normLoud[1]) <= 1.0);
});

test('float32ToWav emits valid RIFF/WAVE header', async () => {
  const wav = float32ToWav(new Float32Array(100), 44100);
  assert.equal(wav.size, 44 + 200);
  const head = new Uint8Array(await wav.arrayBuffer());
  assert.equal(String.fromCharCode(...head.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...head.slice(8, 12)), 'WAVE');
});

test('buildLipSyncTimeline uses server timestamps when present and falls back to weighted syllables', () => {
  const exact = buildLipSyncTimeline('Hello world', 1000, {
    words: ['Hello', 'world'],
    start: [0.0, 0.5],
    end: [0.4, 0.95],
  });
  assert.deepEqual(exact.words, ['Hello', 'world']);
  assert.deepEqual(exact.wtimes, [0, 500]);
  assert.deepEqual(exact.wdurations, [400, 450]);

  const est = buildLipSyncTimeline('[sighs] I... extraordinary!', 3000, null);
  assert.equal(est.words.length, 2);
  assert.ok(est.wdurations[1] > est.wdurations[0], 'longer word should get more speaking time');
});
