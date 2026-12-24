import { EMOTION_COLORS } from '@aivora/shared/emotions';

export default function SegmentComparison({ title, segments = [], isAI = false }) {
  const themeText = isAI ? 'text-purple-300' : 'text-sky-300';
  const themeSurface = isAI ? 'bg-purple-500/5 border-purple-500/20' : 'bg-sky-500/5 border-sky-500/20';

  return (
    <div className={`glass-panel-inner rounded-2xl p-5 flex flex-col gap-4 border min-h-[140px] ${themeSurface}`}>
      <h4 className={`text-[10px] font-bold uppercase tracking-[0.2em] ${themeText}`}>{title}</h4>

      {!Array.isArray(segments) || segments.length === 0 ? (
        <p className="text-gray-500 text-xs italic my-auto">No segments analyzed.</p>
      ) : (
        <div className="flex flex-wrap gap-2.5 items-start">
          {segments.map((seg, i) => {
            const color = EMOTION_COLORS[seg.emotion] || '#94a3b8';
            const pct = Number.isFinite(Number(seg.intensity))
              ? Math.round(Math.max(0, Math.min(1, Number(seg.intensity))) * 100)
              : 0;
            return (
              <div
                key={`${seg.emotion}-${i}`}
                className="flex flex-col gap-1.5 rounded-xl px-3.5 py-2.5 border bg-black/45 max-w-full"
                style={{ borderColor: `${color}45` }}
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[10px] uppercase font-bold tracking-wider" style={{ color }}>
                    ● {seg.emotion || 'neutral'}
                  </span>
                  <span className="text-[10px] font-mono text-gray-400 px-1.5 py-0.5 rounded bg-white/5">
                    {pct}%
                  </span>
                </div>
                <span className="text-xs text-gray-200 leading-relaxed italic break-words">
                  “{seg.text}”
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
