import { ArrowLeft } from 'lucide-react';

function BrandMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2C12.9 8.6 15.4 11.1 22 12C15.4 12.9 12.9 15.4 12 22C11.1 15.4 8.6 12.9 2 12C8.6 11.1 11.1 8.6 12 2Z"
        fill="var(--accent-terracotta)"
      />
    </svg>
  );
}

export default function Header({
  view,
  takeLabel,
  connectionState, // 'connected' | 'verification' | 'demo' | 'offline'
  isFullscreen,
  onGoHome,
  onGoStudio,
}) {
  if (isFullscreen) return null;

  const statusMeta = {
    connected: { dot: 'var(--state-connected)', text: 'API connected' },
    verification: { dot: 'var(--state-notice)', text: 'Verification required' },
    demo: { dot: 'var(--state-notice)', text: 'Demo available' },
    offline: { dot: 'var(--ink-muted)', text: 'Offline' },
  }[connectionState] || { dot: 'var(--ink-muted)', text: 'Checking status' };

  return (
    <header
      className="w-full border-b"
      style={{
        backgroundColor: 'var(--bg-ivory)',
        borderColor: 'var(--divider)',
      }}
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 h-[72px] flex items-center justify-between gap-4">
        {/* Left: Brand & Back */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          {view === 'studio' && (
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Return to landing page"
              className="w-9 h-9 inline-flex items-center justify-center rounded-[6px] border border-[var(--divider)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--divider-strong)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onGoHome();
            }}
            className="inline-flex items-center gap-2.5 text-[var(--ink)] no-underline shrink-0"
          >
            <BrandMark />
            <span className="font-editorial text-[22px] font-semibold tracking-[-0.02em] leading-none">
              AIvora
            </span>
          </a>
        </div>

        {/* Center: Quiet Studio Location */}
        {view === 'studio' && takeLabel && (
          <div className="hidden md:flex items-center gap-2 meta-label text-[var(--ink-muted)]">
            <span>{takeLabel}</span>
          </div>
        )}

        {/* Right: Actions / Operational Status */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          {view === 'landing' && (
            <a
              href="/studio"
              onClick={(e) => {
                e.preventDefault();
                onGoStudio();
              }}
              className="hidden sm:inline-block text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
            >
              Studio
            </a>
          )}

          <div
            className="inline-flex items-center gap-2"
            role="status"
            aria-live="polite"
            title={statusMeta.text}
          >
            <span
              className="w-[7px] h-[7px] rounded-full shrink-0"
              style={{ backgroundColor: statusMeta.dot }}
              aria-hidden="true"
            />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-secondary)] hidden sm:inline">
              {statusMeta.text}
            </span>
          </div>

          {view === 'landing' && (
            <button
              type="button"
              onClick={onGoStudio}
              className="btn-primary !min-h-[38px] !px-4 !text-[12.5px]"
            >
              Open Studio
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
