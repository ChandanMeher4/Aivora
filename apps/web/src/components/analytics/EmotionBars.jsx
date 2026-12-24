import { Activity } from 'lucide-react';

const toPercent = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '50%';
  return `${Math.max(0, Math.min(100, Math.round(((n + 1) / 2) * 100)))}%`;
};

export default function EmotionBars({ originalVad = [0, 0, 0], enhancedVad = [0, 0, 0] }) {
  const metrics = [
    { name: 'Valence', hint: 'Negative ↔ Positive', orig: originalVad[0] ?? 0, curr: enhancedVad[0] ?? 0 },
    { name: 'Arousal', hint: 'Calm ↔ Intense', orig: originalVad[1] ?? 0, curr: enhancedVad[1] ?? 0 },
    { name: 'Dominance', hint: 'Vulnerable ↔ Commanding', orig: originalVad[2] ?? 0, curr: enhancedVad[2] ?? 0 },
  ];

  return (
    <div className="glass-panel-inner rounded-2xl p-6 flex flex-col gap-5 h-full justify-center">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-white/10 pb-3">
        <span className="text-[10px] uppercase tracking-[0.2em] text-gray-300 font-bold flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-purple-400" />
          Emotion Vector Shift (VAD)
        </span>
        <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-wider text-gray-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
            Human
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.7)]" />
            AI Directed
          </span>
        </div>
      </div>

      {metrics.map((m) => (
        <div key={m.name} className="flex flex-col gap-1.5">
          <div className="flex justify-between items-baseline gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-gray-200">{m.name}</span>
              <span className="ml-2 text-[10px] text-gray-500 hidden sm:inline">{m.hint}</span>
            </div>
            <span className="text-[11px] font-mono text-gray-400">
              {Number(m.orig).toFixed(2)} → <strong className="text-purple-300">{Number(m.curr).toFixed(2)}</strong>
            </span>
          </div>
          <div className="w-full bg-black/60 rounded-lg border border-white/5 p-1.5 flex flex-col gap-1.5">
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500/80 rounded-full transition-all duration-700"
                style={{ width: toPercent(m.orig) }}
              />
            </div>
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-purple-500 rounded-full transition-all duration-700 delay-150 shadow-[0_0_10px_rgba(168,85,247,0.7)]"
                style={{ width: toPercent(m.curr) }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
