import { ArrowRight, Play } from 'lucide-react';
import { DEMO_PERFORMANCES } from '../../lib/demos.js';
import { getDemoPath } from '../../hooks/useAppRoute.js';
import FallbackFace from '../avatar/FallbackFace.jsx';
import Footer from '../layout/Footer.jsx';

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'The voice',
    desc: 'Record up to 60 seconds or upload an audio clip. AIvora transcribes the original delivery across 7 languages.',
    cue: '00:00:05:12 · RAW AUDIO',
  },
  {
    num: '02',
    title: 'The subtext',
    desc: 'Acoustic prosody hints and phrasing are read together to map valence, arousal, dominance, and possible hidden tension.',
    cue: '[sighs] · [pause] · emphasis',
  },
  {
    num: '03',
    title: 'The performance',
    desc: 'Read the annotated script side by side, then hear and watch the line re-performed through expressive synthesis.',
    cue: 'WAV · 44.1 KHZ · 3D STAGE',
  },
];

const DEMO_META = {
  'subtext-fine': {
    arc: 'Contradiction · frustrated',
    summary: 'Positive wording with frustration underneath — subtext detected.',
    previewCue: '[sighs] I\'m... I\'m totally fine.',
  },
  'breakthrough-joy': {
    arc: 'Hopeful → excited',
    summary: 'A restrained reflection that lifts into genuine relief and momentum.',
    previewCue: '[pause] we ACTUALLY launched it today!',
  },
  'quiet-farewell': {
    arc: 'Sadness arc',
    summary: 'A quiet farewell shaped through softer pacing and trailing pauses.',
    previewCue: '[whispers] waited a LITTLE longer.',
  },
};

export default function LandingPage({ onNavigate }) {
  const goStudio = () => onNavigate('/studio');

  return (
    <div className="w-full">
      {/* Asymmetric Editorial Hero */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left: Headline & Actions */}
          <div className="lg:col-span-6 animate-reveal">
            <p className="meta-label mb-5" style={{ color: 'var(--accent-terracotta)' }}>
              Voice-direction studio
            </p>
            <h1 className="font-editorial text-[44px] sm:text-[62px] lg:text-[72px] font-medium tracking-[-0.03em] leading-[1.02] text-[var(--ink)]">
              The world speaks in subtext.
              <span
                className="block italic font-normal mt-1"
                style={{ color: 'var(--accent-terracotta)' }}
              >
                Give it a voice.
              </span>
            </h1>

            <p className="mt-6 text-[16px] sm:text-[17px] leading-[1.6] text-[var(--ink-secondary)] max-w-[46ch]">
              Speak a line. Discover the emotion beneath it. Read the directed script and hear how
              it could have been performed.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={goStudio} className="btn-primary !min-h-[46px] !px-6">
                Enter the studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(getDemoPath(DEMO_PERFORMANCES[0].id))}
                className="btn-secondary !min-h-[46px] !px-5"
              >
                <Play className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
                Try an interactive demo
              </button>
            </div>

            <p className="mt-5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
              Single-turn studio · Not a chatbot · No account required
            </p>
          </div>

          {/* Right: Art-Directed Dark Stage Plate (no floating glass, zero 3D chunk on landing) */}
          <div className="lg:col-span-6">
            <figure
              className="m-0 rounded-[8px] overflow-hidden border"
              style={{ borderColor: 'var(--stage-border)', backgroundColor: 'var(--stage)' }}
            >
              <div className="px-5 pt-4 pb-2 flex items-center justify-between border-b border-white/[0.06]">
                <span className="font-editorial text-[15px] text-[var(--stage-ink)]/90">
                  The performance
                </span>
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--stage-muted)]">
                  ADR Preview
                </span>
              </div>

              <div className="relative aspect-[16/10] flex flex-col items-center justify-center px-6 py-8">
                <FallbackFace
                  vad={[-0.72, 0.58, -0.25]}
                  emotion="frustrated"
                  variant="stage"
                  size={205}
                />
                <div className="absolute bottom-4 left-5 right-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--stage-muted)]">
                    <span>00:00:04:12 · DIRECTED DELIVERY</span>
                    <span style={{ color: 'var(--accent-terracotta)' }}>SUBTEXT</span>
                  </div>
                  <div className="h-[2px] w-full bg-white/15">
                    <div className="h-full w-[62%]" style={{ backgroundColor: 'var(--accent-terracotta)' }} />
                  </div>
                </div>
              </div>

              <figcaption
                className="px-5 py-4 border-t border-white/[0.07]"
                style={{ backgroundColor: 'var(--stage-surface)' }}
              >
                <p className="font-editorial text-[17px] sm:text-[18px] leading-[1.45] text-[var(--stage-ink)]">
                  <span className="italic" style={{ color: '#C9836C' }}>[sighs]</span>{' '}
                  I&apos;m... I&apos;m totally fine.{' '}
                  <span className="italic" style={{ color: '#C9836C' }}>[looks away]</span>{' '}
                  Really, congratulations—without even{' '}
                  <strong className="font-semibold">TELLING</strong> me.
                </p>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Three-Step Explanation — Hairline Editorial Columns (not floating cards) */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-14 border-t border-[var(--divider)]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-0">
          {PROCESS_STEPS.map((step, i) => (
            <div
              key={step.num}
              className={`${i > 0 ? 'md:border-l md:border-[var(--divider)] md:pl-10' : ''} ${
                i < PROCESS_STEPS.length - 1 ? 'md:pr-10' : ''
              }`}
            >
              <span className="font-mono-tech text-[11px] text-[var(--accent-terracotta)]">
                {step.num}
              </span>
              <h2 className="font-editorial text-[26px] font-medium tracking-[-0.02em] text-[var(--ink)] mt-2 mb-2.5">
                {step.title}
              </h2>
              <p className="text-[14px] leading-[1.65] text-[var(--ink-secondary)] mb-5 max-w-[36ch]">
                {step.desc}
              </p>
              <span className="font-mono-tech text-[10.5px] tracking-[0.06em] text-[var(--ink-muted)] border-t border-[var(--divider)] pt-2.5 inline-block">
                {step.cue}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Demo Showcase */}
      <section className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-14 border-t border-[var(--divider)]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="meta-label mb-2">Interactive demos</p>
            <h2 className="font-editorial text-[34px] sm:text-[42px] font-medium tracking-[-0.025em] leading-[1.08] text-[var(--ink)]">
              Three lines. Three different stories.
            </h2>
          </div>
          <p className="text-[13.5px] text-[var(--ink-muted)] max-w-[40ch]">
            Pre-rendered Cartesia samples with real waveforms, exact word timestamps, and avatar lip-sync — no API call required.
          </p>
        </div>

        <div className="border-t border-[var(--divider)]">
          {DEMO_PERFORMANCES.map((demo, idx) => {
            const meta = DEMO_META[demo.id] || {};
            const path = getDemoPath(demo.id);
            return (
              <a
                key={demo.id}
                href={path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(path);
                }}
                className="group grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-center py-6 border-b border-[var(--divider)] hover:bg-[var(--surface-paper)] transition-colors px-2 -mx-2 rounded-[4px]"
              >
                <div className="md:col-span-3 flex items-baseline gap-3">
                  <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    0{idx + 1}
                  </span>
                  <div>
                    <h3 className="font-editorial text-[22px] font-medium text-[var(--ink)] group-hover:text-[var(--accent-terracotta)] transition-colors">
                      {demo.label}
                    </h3>
                    <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-muted)] mt-0.5">
                      {meta.arc || demo.tag}
                    </p>
                  </div>
                </div>

                <div className="md:col-span-4">
                  <p className="font-editorial italic text-[17px] text-[var(--ink-secondary)] leading-[1.45]">
                    {meta.previewCue || `“${demo.transcript}”`}
                  </p>
                </div>

                <div className="md:col-span-3">
                  <p className="text-[13px] text-[var(--ink-muted)] leading-[1.5]">
                    {meta.summary}
                  </p>
                </div>

                <div className="md:col-span-2 md:text-right">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ink)] group-hover:text-[var(--accent-terracotta)] transition-colors">
                    Open demo
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      <Footer onGoStudio={goStudio} />
    </div>
  );
}
