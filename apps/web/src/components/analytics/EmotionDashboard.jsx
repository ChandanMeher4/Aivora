import { EMOTION_MARKER_COLORS } from '../../lib/audio.js';

function clampUnit(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-1, Math.min(1, n));
}

function DivergingTrack({ value, color, label }) {
  const clamped = clampUnit(value);
  const widthPct = Math.abs(clamped) * 50;
  const leftPct = clamped >= 0 ? 50 : 50 - widthPct;

  return (
    <div className="grid grid-cols-[64px_1fr_46px] items-center gap-3">
      <span className="font-mono-tech text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
        {label}
      </span>
      <div className="relative h-[5px] rounded-[1px] bg-[var(--surface-sand)] overflow-hidden">
        {/* Zero center axis */}
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-[var(--divider-strong)]"
        />
        <span
          className="absolute top-0 bottom-0 transition-[left,width] duration-500"
          style={{
            left: `${leftPct}%`,
            width: `${Math.max(widthPct, 0.8)}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span className="font-mono-tech text-[11px] text-right text-[var(--ink)]">
        {clamped > 0 ? `+${clamped.toFixed(2)}` : clamped.toFixed(2)}
      </span>
    </div>
  );
}

function SegmentColumn({ title, segments = [] }) {
  return (
    <div className="flex flex-col">
      <p className="meta-label pb-3 border-b border-[var(--divider)]">{title}</p>
      {!Array.isArray(segments) || segments.length === 0 ? (
        <p className="text-[13px] text-[var(--ink-muted)] italic py-5">No phrase segments returned.</p>
      ) : (
        <ul className="list-none m-0 p-0 divide-y divide-[var(--divider)]">
          {segments.map((seg, i) => {
            const color = EMOTION_MARKER_COLORS[seg.emotion] || 'var(--ink-muted)';
            const pct = Number.isFinite(Number(seg.intensity))
              ? Math.round(Math.max(0, Math.min(1, Number(seg.intensity))) * 100)
              : 0;

            return (
              <li key={`${seg.emotion}-${i}`} className="py-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.08em]"
                    style={{ color }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    {seg.emotion || 'neutral'}
                  </span>
                  <span className="font-mono-tech text-[10.5px] text-[var(--ink-muted)]">
                    {pct}%
                  </span>
                </div>
                <p className="font-editorial text-[17px] leading-[1.48] text-[var(--ink)] m-0">
                  “{seg.text}”
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function EmotionDashboard({ result }) {
  if (!result) return null;

  const orig = Array.isArray(result.original_vad) ? result.original_vad : [0, 0, 0];
  const enh = Array.isArray(result.enhanced_vad) ? result.enhanced_vad : [0, 0, 0];

  const dimensions = [
    { key: 'Valence', hint: 'Negative ↔ positive', orig: orig[0], enh: enh[0] },
    { key: 'Arousal', hint: 'Calm ↔ activated', orig: orig[1], enh: enh[1] },
    { key: 'Dominance', hint: 'Subdued ↔ assertive', orig: orig[2], enh: enh[2] },
  ];

  return (
    <section aria-label="Emotional analysis" className="flex flex-col gap-10 animate-reveal">
      {/* 1. Emotional Movement — True -1 to +1 Diverging VAD Axes */}
      <div className="rounded-[8px] border border-[var(--divider)] bg-[var(--surface-paper)] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-[var(--divider)]">
          <div>
            <h2 className="font-editorial text-[24px] font-medium tracking-[-0.02em] leading-none text-[var(--ink)]">
              Emotional movement
            </h2>
            <p className="text-[13px] text-[var(--ink-muted)] mt-1.5">
              An interpretation of how the delivery shifts across three expressive dimensions (−1 to +1).
            </p>
          </div>

          <div className="flex items-center gap-5 font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-[3px]" style={{ backgroundColor: 'var(--graphite)' }} />
              Original
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-[3px]" style={{ backgroundColor: 'var(--accent-terracotta)' }} />
              Directed
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 pt-6">
          {dimensions.map((dim) => (
            <div key={dim.key} className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="meta-label text-[var(--ink)]">{dim.key}</span>
                <span className="text-[11px] text-[var(--ink-muted)]">{dim.hint}</span>
              </div>
              <DivergingTrack label="Original" value={dim.orig} color="var(--graphite)" />
              <DivergingTrack label="Directed" value={dim.enh} color="var(--accent-terracotta)" />
              <div className="grid grid-cols-[64px_1fr_46px] gap-3 font-mono-tech text-[9.5px] text-[var(--ink-muted)]">
                <span />
                <div className="flex justify-between">
                  <span>−1</span>
                  <span>0</span>
                  <span>+1</span>
                </div>
                <span />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Director's Interpretation */}
      {result.analysis_report && (
        <div className="max-w-[74ch]">
          <p className="meta-label mb-2">The director&apos;s interpretation</p>
          <p className="font-editorial text-[20px] sm:text-[22px] leading-[1.58] text-[var(--ink)]">
            {result.analysis_report}
          </p>
        </div>
      )}

      {/* 3. Original vs Directed Segment Comparison */}
      <div className="pt-6 border-t border-[var(--divider)] grid grid-cols-1 md:grid-cols-2 gap-10">
        <SegmentColumn title="Original speech segments" segments={result.original_segments} />
        <SegmentColumn title="AI directed delivery segments" segments={result.enhanced_segments} />
      </div>
    </section>
  );
}
