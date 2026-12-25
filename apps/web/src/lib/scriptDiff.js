/**
 * Split a directed script into inline spoken words and [stage direction] cues
 * so typography can render cues in muted italic terracotta and track spoken-word sync.
 */
export function tokenizeDirectedScript(text = '') {
  if (!text) return [];
  const parts = text.split(/(\[[^\]]+\])/g);
  const tokens = [];
  let wordIndex = 0;

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('[') && part.endsWith(']')) {
      tokens.push({ type: 'direction', value: part, wordIndex: -1 });
      continue;
    }

    const segments = part.split(/(\s+)/);
    for (const seg of segments) {
      if (!seg) continue;
      if (/^\s+$/.test(seg)) {
        tokens.push({ type: 'space', value: seg, wordIndex: -1 });
      } else {
        const letters = seg.replace(/[^\p{L}]/gu, '');
        const isEmphasized = letters.length >= 2 && letters === letters.toUpperCase();
        tokens.push({
          type: 'word',
          value: seg,
          emphasized: isEmphasized,
          wordIndex: wordIndex++,
        });
      }
    }
  }

  return tokens;
}

function normalizeWord(word) {
  return String(word || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Lightweight LCS-free sequential word diff highlighting:
 * - retained words
 * - inserted stage directions
 * - added / altered words or punctuation pacing changes
 */
export function computeScriptDiff(originalText = '', directedText = '') {
  const origWords = originalText.trim().split(/\s+/).filter(Boolean);
  const origNorm = origWords.map(normalizeWord);
  const tokens = tokenizeDirectedScript(directedText);

  let cursor = 0;
  return tokens.map((token) => {
    if (token.type === 'space') return { ...token, diff: 'space' };
    if (token.type === 'direction') return { ...token, diff: 'direction' };

    const norm = normalizeWord(token.value);
    if (!norm) return { ...token, diff: 'added' };

    // Search a short lookahead window for retained spoken words
    const maxLookahead = Math.min(origNorm.length, cursor + 6);
    let matchIdx = -1;
    for (let i = cursor; i < maxLookahead; i++) {
      if (origNorm[i] === norm) {
        matchIdx = i;
        break;
      }
    }

    if (matchIdx !== -1) {
      const origRaw = origWords[matchIdx];
      cursor = matchIdx + 1;
      const pacingChanged = origRaw !== token.value;
      return {
        ...token,
        diff: pacingChanged ? 'modified' : 'retained',
      };
    }

    return { ...token, diff: 'added' };
  });
}
