import { Activity, ArrowLeft } from 'lucide-react';

export default function Header({ showBack, onBack, isConnected, isFullscreen }) {
  if (isFullscreen) return null;

  return (
    <header className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 pt-6 pb-4 flex items-center justify-between z-20">
      <div className="flex items-center gap-3">
        {showBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to landing page"
            className="p-2 rounded-xl border border-white/10 bg-white/5 text-gray-300 hover:text-white hover:border-purple-500/40 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="p-2 rounded-xl bg-purple-500/15 border border-purple-500/30">
          <Activity className="w-5 h-5 text-purple-300" />
        </div>
        <div>
          <span className="text-lg font-extrabold tracking-tight text-white">AIvora</span>
          <p className="hidden sm:block text-[10px] uppercase tracking-[0.2em] text-gray-400">
            Neural Emotion Cinema Engine
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-black/40 backdrop-blur-md">
        <span
          className={`w-2 h-2 rounded-full ${
            isConnected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-amber-400 animate-pulse'
          }`}
        />
        <span className="text-[11px] font-medium text-gray-300">
          {isConnected ? 'API Live' : 'Demo Ready'}
        </span>
      </div>
    </header>
  );
}
