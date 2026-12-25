import { useMemo, useState } from 'react';
import { Check, Copy, Info } from 'lucide-react';
import { computeScriptDiff, tokenizeDirectedScript } from '../../lib/scriptDiff.js';

export default function ScriptComparison({
  originalText = '',
  directedText = '',
  subtextDetected = false,
  subtextReason = '',
  activeWordIndex = -1,
}) {
  const [mode, setMode] = useState('side-by-side'); // 'side-by-side' | 'diff'
  const [copied, setCopied] = useState(false);

  const tokens = useMemo(() => tokenizeDirectedScript(directedText), [directedText]);
  const diffTokens = useMemo(
    () => computeScriptDiff(originalText, directedText),
    [originalText, directedText],
  );

  const handleCopy = async () => {
    if (!directedText) return;
    try {
      await navigator.clipboard.writeText(directedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  if (!directedText) return null;

  return (
    <section
      aria-label="Directed script comparison"
      className="rounded-[8px] border border-[var(--divider)] bg-[var(--surface-paper)] overflow-hidden animate-reveal"
    >
      {/* Top Toolbar */}
      <div className="px-5 sm:px-7 py-4 border-b border-[var(--divider)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-[24px] font-medium tracking-[-0.02em] leading-none text-[var(--ink)]">
            From words to performance
          </h2>
          <p className="meta-label mt-1.5">Script transformation</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Side by side vs Compare toggle */}
          <div
            role="group"
            aria-label="Script view mode"
            className="inline-flex rounded-[6px] border border-[var(--divider)] bg-[var(--surface-sand)] p-0.5"
          >
            {[
              { id: 'side-by-side', label: 'Side by side' },
              { id: 'diff', label: 'Compare changes' },
            ].map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  aria-pressed={active}
                  className={`h-[30px] px-3 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-paper)] text-[var(--ink)] border border-[var(--divider)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary !min-h-[34px] !text-[12px]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--state-connected)]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy script'}
          </button>
        </div>
      </div>

      {/* Script Body */}
      {mode === 'side-by-side' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 p-5 sm:p-7 border-b lg:border-b-0 lg:border-r border-[var(--divider)]">
            <p className="meta-label mb-3">Original words</p>
            <p className="font-editorial text-[20px] sm:text-[21px] leading-[1.58] text-[var(--ink-secondary)] max-w-[44ch]">
              “{originalText}”
            </p>
          </div>

          <div className="lg:col-span-7 p-5 sm:p-7">
            <p className="meta-label mb-3">Directed performance</p>
            <p className="font-editorial text-[22px] sm:text-[25px] leading-[1.55] text-[var(--ink)] max-w-[56ch]">
              {tokens.map((tok, i) => {
                if (tok.type === 'space') return tok.value;
                if (tok.type === 'direction') {
                  return (
                    <span
                      key={i}
                      className="italic font-normal mr-0.5"
                      style={{ color: 'var(--accent-terracotta)' }}
                    >
                      {tok.value}
                    </span>
                  );
                }
                const isSpeaking = activeWordIndex >= 0 && tok.wordIndex === activeWordIndex;
                return (
                  <span
                    key={i}
                    className={`rounded-[3px] transition-colors duration-100 ${
                      tok.emphasized ? 'font-semibold' : ''
                    } ${isSpeaking ? 'bg-[var(--accent-terracotta-soft)] px-0.5 -mx-0.5' : ''}`}
                    style={isSpeaking ? { color: 'var(--accent-terracotta-hover)' } : undefined}
                  >
                    {tok.value}
                  </span>
                );
              })}
            </p>
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-4 mb-4 text-[11.5px] text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--ink-muted)]/30" />
              Retained words
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: 'var(--accent-terracotta)' }} />
              Added stage direction
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--surface-sand)] border border-[var(--divider-strong)]" />
              Pacing / emphasis change
            </span>
          </div>

          <p className="font-editorial text-[22px] sm:text-[24px] leading-[1.65] text-[var(--ink)] max-w-[68ch]">
            {diffTokens.map((tok, i) => {
              if (tok.type === 'space') return tok.value;
              if (tok.diff === 'direction') {
                return (
                  <span
                    key={i}
                    className="italic px-1.5 py-0.5 rounded-[3px] text-[0.9em]"
                    style={{
                      color: 'var(--accent-terracotta-hover)',
                      backgroundColor: 'var(--accent-terracotta-soft)',
                    }}
                  >
                    {tok.value}
                  </span>
                );
              }
              if (tok.diff === 'modified' || tok.diff === 'added') {
                return (
                  <span
                    key={i}
                    className={`px-1 rounded-[3px] border-b border-[var(--accent-terracotta)]/60 ${
                      tok.emphasized ? 'font-semibold' : ''
                    }`}
                    style={{ backgroundColor: 'var(--surface-sand)' }}
                  >
                    {tok.value}
                  </span>
                );
              }
              return (
                <span key={i} className="text-[var(--ink-secondary)]">
                  {tok.value}
                </span>
              );
            })}
          </p>
        </div>
      )}

      {/* Discreet Subtext Annotation */}
      {subtextDetected && (
        <div
          className="px-5 sm:px-7 py-4 border-t border-[var(--divider)] flex items-start gap-3"
          style={{ backgroundColor: 'var(--accent-terracotta-soft)' }}
        >
          <Info
            className="w-4 h-4 mt-0.5 shrink-0"
            style={{ color: 'var(--accent-terracotta)' }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="meta-label" style={{ color: 'var(--accent-terracotta-hover)' }}>
              What the delivery suggests · possible subtext
            </p>
            <p className="text-[13.5px] leading-[1.55] text-[var(--ink)] mt-1 max-w-[78ch]">
              {subtextReason ||
                'Vocal delivery cues suggest tension between the literal wording and the underlying tone.'}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
