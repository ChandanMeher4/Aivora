export default function Footer({ onGoStudio }) {
  return (
    <footer
      className="w-full border-t mt-16"
      style={{ borderColor: 'var(--divider)', backgroundColor: 'var(--bg-ivory)' }}
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
          <span className="font-editorial text-lg font-semibold text-[var(--ink)] tracking-[-0.015em]">
            AIvora
          </span>
          <span className="text-[12.5px] text-[var(--ink-muted)]">
            Single-turn voice-direction studio · Script, synthesis &amp; 3D performance
          </span>
        </div>

        <div className="flex items-center gap-5 text-[12.5px]">
          <a
            href="/studio"
            onClick={(e) => {
              e.preventDefault();
              onGoStudio();
            }}
            className="text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
          >
            Studio
          </a>
          <a
            href="https://github.com/ChandanMeher4/Aivora"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
          >
            GitHub
          </a>
          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">v2.0</span>
        </div>
      </div>
    </footer>
  );
}
