import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScriptDiff, tokenizeDirectedScript } from '../src/lib/scriptDiff.js';
import { computePeaksFromSamples, formatDuration, formatTimecode, formatBytes } from '../src/lib/audio.js';

test('tokenizeDirectedScript separates cues, emphasized words, and normal words', () => {
  const tokens = tokenizeDirectedScript('[sighs] I am TOTALLY fine.');
  assert.equal(tokens[0].type, 'direction');
  assert.equal(tokens[0].value, '[sighs]');

  const words = tokens.filter((t) => t.type === 'word');
  assert.equal(words.length, 4);
  assert.equal(words[2].value, 'TOTALLY');
  assert.equal(words[2].emphasized, true);
  assert.equal(words[1].emphasized, false);
});

test('computeScriptDiff identifies retained, modified, and inserted stage directions', () => {
  const diff = computeScriptDiff('I am fine.', '[sighs] I am... FINE.');
  const meaningful = diff.filter((t) => t.type !== 'space');
  assert.equal(meaningful[0].diff, 'direction');
  assert.equal(meaningful[1].diff, 'retained');
  assert.equal(meaningful[2].diff, 'modified');
  assert.equal(meaningful[3].diff, 'modified');
});

test('audio formatting helpers return clean monospaced output', () => {
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatTimecode(4.5), '00:00:04:12');
  assert.equal(formatBytes(2048), '2 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.0 MB');
  const peaks = computePeaksFromSamples(new Float32Array([0, 0.5, 0, -1]), 2);
  assert.equal(peaks.length, 2);
  assert.equal(peaks[1], 1);
  assert.ok(peaks[0] >= 0.49 && peaks[0] <= 0.51);
});
