import { AlertCircle, X } from 'lucide-react';

export default function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="rounded-[6px] border px-4 py-3 flex items-start justify-between gap-3"
      style={{
        borderColor: 'rgba(155, 61, 47, 0.35)',
        backgroundColor: 'var(--state-error-soft)',
        color: 'var(--state-error)',
      }}
    >
      <div className="flex items-start gap-2.5 text-[13px] leading-[1.45]">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span className="text-[var(--ink)]">{message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] rounded-[4px] shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
