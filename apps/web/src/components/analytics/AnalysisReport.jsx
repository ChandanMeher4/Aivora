import { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';

export default function AnalysisReport({ report, enhancedText }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!enhancedText) return;
    try {
      await navigator.clipboard.writeText(enhancedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="glass-panel-inner rounded-2xl p-6 border border-purple-500/25 flex flex-col gap-4 h-full justify-between bg-gradient-to-br from-black/60 to-purple-950/35">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-purple-500/20">
          <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            AI Director Report
          </h4>
          {enhancedText && (
            <button
              type="button"
              onClick={handleCopy}
              className="text-[10px] uppercase tracking-wider font-bold text-gray-300 hover:text-white px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 hover:border-purple-400/40 flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy Script'}
            </button>
          )}
        </div>
        <p className="text-sm text-gray-200 leading-relaxed">{report}</p>
      </div>

      {enhancedText && (
        <div className="rounded-xl bg-black/50 border border-white/10 p-3.5">
          <p className="text-[10px] uppercase tracking-wider text-purple-300 font-bold mb-1">Directed Script</p>
          <p className="text-xs text-gray-300 leading-relaxed font-medium">{enhancedText}</p>
        </div>
      )}
    </div>
  );
}
