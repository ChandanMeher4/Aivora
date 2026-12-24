import { ShieldAlert, X } from 'lucide-react';

export default function ConsentModal({ open, onCancel, onAccept }) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="glass-panel rounded-3xl p-6 max-w-md w-full border border-purple-500/30">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 text-amber-300">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h3 id="consent-title" className="text-base font-bold text-white">
              Voice Cloning Consent
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close consent dialog"
            className="p-1 text-gray-400 hover:text-white rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-gray-300 leading-relaxed mb-4">
          Local XTTS v2 voice cloning temporarily processes your audio solely to synthesize the
          enhanced line and deletes the file immediately afterward.
        </p>
        <p className="text-xs text-gray-400 leading-relaxed mb-6">
          By enabling voice cloning, you confirm that this recording is your own voice or that you
          have explicit permission from the speaker.
        </p>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-white/10 text-xs font-semibold text-gray-300 hover:bg-white/5 transition"
          >
            Keep Cloud Voice
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white transition"
          >
            I Confirm &amp; Enable
          </button>
        </div>
      </div>
    </div>
  );
}
