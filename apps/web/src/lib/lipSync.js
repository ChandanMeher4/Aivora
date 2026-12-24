/**
 * Convert Cartesia word timestamps or a syllable/pause-weighted estimate
 * into TalkingHead speakAudio timing arrays ({ words, wtimes, wdurations }).
 */
export function buildLipSyncTimeline(enhancedText, durationMs, serverTimestamps = null) {
  if (
    serverTimestamps &&
    Array.isArray(serverTimestamps.words) &&
    Array.isArray(serverTimestamps.start) &&
    Array.isArray(serverTimestamps.end) &&
    serverTimestamps.words.length > 0 &&
    serverTimestamps.words.length === serverTimestamps.start.length
  ) {
    const words = [];
    const wtimes = [];
    const wdurations = [];

    for (let i = 0; i < serverTimestamps.words.length; i++) {
      const w = String(serverTimestamps.words[i] || '').trim();
      if (!w) continue;
      const startMs = Math.max(0, Math.round(serverTimestamps.start[i] * 1000));
      const endMs = Math.max(startMs + 40, Math.round((serverTimestamps.end[i] ?? serverTimestamps.start[i] + 0.2) * 1000));
      words.push(w);
      wtimes.push(startMs);
      wdurations.push(endMs - startMs);
    }

    if (words.length > 0) {
      return { words, wtimes, wdurations };
    }
  }

  const clean = (enhancedText || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  if (!clean || durationMs <= 0) {
    return { words: [], wtimes: [], wdurations: [] };
  }

  const tokens = clean.split(' ').filter(Boolean);
  const weights = tokens.map((token) => {
    const letters = token.replace(/[^\p{L}\p{N}]/gu, '');
    const vowelGroups = letters.match(/[aeiouyAEIOUY]+/g);
    const syllables = Math.max(1, vowelGroups ? vowelGroups.length : Math.ceil(letters.length / 3));
    const pauseAfter = token.includes('...') || token.includes('—')
      ? 2.2
      : /[.!?]$/.test(token)
      ? 1.5
      : /[,;:]$/.test(token)
      ? 0.8
      : 0.25;
    return { token, speakWeight: syllables + letters.length * 0.12, pauseWeight: pauseAfter };
  });

  const totalWeight = weights.reduce((s, w) => s + w.speakWeight + w.pauseWeight, 0) || 1;
  const words = [];
  const wtimes = [];
  const wdurations = [];

  let cursor = 0;
  for (const item of weights) {
    const speakMs = Math.max(45, Math.round((item.speakWeight / totalWeight) * durationMs));
    const pauseMs = Math.round((item.pauseWeight / totalWeight) * durationMs);
    words.push(item.token);
    wtimes.push(cursor);
    wdurations.push(speakMs);
    cursor += speakMs + pauseMs;
  }

  return { words, wtimes, wdurations };
}
