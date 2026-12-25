import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function ConsentModal({ open, onCancel, onAccept }) {
  const acceptBtnRef = useRef(null);

  useEffect(() => {
    if (open) {
      acceptBtnRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#191817]/60"
    >
      <div className="rounded-[8px] border border-[var(--divider)] bg-[var(--surface-paper)] p-6 sm:p-7 max-w-md w-full">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--divider)]">
          <div>
            <p className="meta-label mb-1">Optional voice cloning</p>
            <h3 id="consent-title" className="font-editorial text-[24px] font-medium text-[var(--ink)] leading-tight">
              Confirm voice-cloning consent
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close consent dialog"
            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] rounded-[4px]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-5 space-y-3 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
          <p>
            When XTTS voice cloning is enabled, your uploaded or recorded audio is sent temporarily
            to the synthesis worker solely to speak back the directed line.
          </p>
          <p>
            Files are deleted immediately after processing. By continuing, you confirm the recording
            is your own voice or that you have explicit permission from the speaker.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--divider)]">
          <button type="button" onClick={onCancel} className="btn-secondary">
            Keep Cloud Voice
          </button>
          <button ref={acceptBtnRef} type="button" onClick={onAccept} className="btn-primary">
            I confirm &amp; enable
          </button>
        </div>
      </div>
    </div>
  );
}
