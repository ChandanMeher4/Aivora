import { lazy, Suspense } from 'react';
import { Download, Maximize2, Minimize2, Play, RotateCcw, Square } from 'lucide-react';
import { formatTimecode } from '../../lib/audio.js';
import AvatarErrorBoundary from '../avatar/AvatarErrorBoundary.jsx';
import FallbackFace from '../avatar/FallbackFace.jsx';
import AudioWaveform from './AudioWaveform.jsx';

const CinemaAvatar = lazy(() => import('../avatar/CinemaAvatar.jsx'));

const STAGE_COPY = {
  upload: 'Transferring your recording.',
  stt: 'Identifying the original spoken words.',
  director: 'Interpreting emotion and possible subtext.',
  tts: 'Generating expressive speech for the directed line.',
};

export default function PerformanceStage({
  avatarRef,
  avatarMode,
  onToggleAvatarMode,
  voiceCloneAvailable,
  useVoiceClone,
  onToggleVoiceClone,
  hasResult,
  isDemo,
  loading,
  loadingStage,
  currentEmotion,
  activeVad,
  isFullscreen,
  onToggleFullscreen,
  onAvatarError,
  onExportJson,
  enhancedAudioUrl,
  enhancedPeaks,
  enhancedDurationSec,
  enhancedAudioRef,
  playbackTime,
  onPlaybackTimeUpdate,
  onPlaybackStateChange,
  onReplayAvatar,
  demoSpeaking,
  onToggleDemoSpeech,
}) {
  const progress =
    enhancedDurationSec > 0 ? Math.max(0, Math.min(1, playbackTime / enhancedDurationSec)) : 0;

  const stageHelper = loadingStage.toLowerCase().includes('transcrib')
    ? STAGE_COPY.stt
    : loadingStage.toLowerCase().includes('director') || loadingStage.toLowerCase().includes('emotion')
    ? STAGE_COPY.director
    : loadingStage.toLowerCase().includes('synthesiz') || loadingStage.toLowerCase().includes('clon') || loadingStage.toLowerCase().includes('stream')
    ? STAGE_COPY.tts
    : STAGE_COPY.upload;

  return (
    <section
      aria-label="Performance stage"
      className={
        isFullscreen
          ? 'stage-scope fixed inset-0 z-50 bg-[var(--stage)] flex flex-col p-4 sm:p-6'
          : 'flex flex-col gap-3 min-w-0'
      }
    >
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 ${
          isFullscreen ? 'pb-3 border-b border-white/10 mb-3' : 'pb-2'
        }`}
      >
        <h2
          className={`font-editorial text-[26px] font-medium tracking-[-0.02em] leading-none ${
            isFullscreen ? 'text-[var(--stage-ink)]' : 'text-[var(--ink)]'
          }`}
        >
          The performance
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {/* 2D / 3D Switch */}
          <div
            role="group"
            aria-label="Avatar display mode"
            className={`inline-flex rounded-[6px] border p-0.5 ${
              isFullscreen
                ? 'border-white/15 bg-white/5'
                : 'border-[var(--divider)] bg-[var(--surface-sand)]'
            }`}
          >
            {['2d', '3d'].map((mode) => {
              const active = avatarMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onToggleAvatarMode(mode)}
                  aria-pressed={active}
                  className={`min-w-[38px] h-[30px] px-2.5 rounded-[4px] font-mono-tech text-[11px] uppercase transition-colors cursor-pointer ${
                    active
                      ? isFullscreen
                        ? 'bg-[var(--accent-terracotta)] text-white'
                        : 'bg-[var(--ink)] text-[var(--surface-paper)]'
                      : isFullscreen
                      ? 'text-[var(--stage-muted)] hover:text-white'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          {/* Expose XTTS toggle only when worker is actually available */}
          {voiceCloneAvailable && (
            <button
              type="button"
              role="switch"
              aria-checked={useVoiceClone}
              onClick={onToggleVoiceClone}
              className={`h-[34px] px-3 rounded-[6px] border text-[12px] font-medium transition-colors cursor-pointer ${
                useVoiceClone
                  ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta-soft)] text-[var(--accent-terracotta)]'
                  : isFullscreen
                  ? 'border-white/15 text-[var(--stage-ink)] hover:bg-white/10'
                  : 'border-[var(--divider)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              {useVoiceClone ? 'XTTS Clone: On' : 'Cloud Voice'}
            </button>
          )}

          {/* Export JSON only for completed real results */}
          {hasResult && !isDemo && !loading && !isFullscreen && (
            <button type="button" onClick={onExportJson} className="btn-secondary !min-h-[34px] !text-[12px]">
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className={`h-[34px] px-3 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isFullscreen
                ? 'border-white/20 text-[var(--stage-ink)] hover:bg-white/10'
                : 'border-[var(--divider)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      {/* Dark Charcoal Performance Viewport (the single dark environment) */}
      <div
        className={`stage-scope relative w-full rounded-[6px] overflow-hidden border ${
          isFullscreen
            ? 'flex-1 border-white/10'
            : 'aspect-[16/10] sm:aspect-[16/9.5] min-h-[300px] border-[var(--stage-border)]'
        }`}
        style={{ backgroundColor: 'var(--stage)' }}
      >
        {avatarMode === '3d' ? (
          <AvatarErrorBoundary vad={activeVad} emotion={currentEmotion} onCrash={onAvatarError}>
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center">
                  <FallbackFace vad={activeVad} emotion={currentEmotion} variant="stage" size={230} />
                </div>
              }
            >
              <CinemaAvatar ref={avatarRef} onLoadError={onAvatarError} />
            </Suspense>
          </AvatarErrorBoundary>
        ) : (
          <div className="w-full h-full flex items-center justify-center pb-8">
            <FallbackFace
              vad={activeVad}
              emotion={currentEmotion}
              loading={loading}
              variant="stage"
              size={isFullscreen ? 320 : 250}
            />
          </div>
        )}

        {/* Purposeful Empty State Overlay */}
        {!hasResult && !loading && (
          <div className="pointer-events-none absolute inset-x-0 bottom-12 flex flex-col items-center text-center px-6">
            <div className="px-4 py-2 rounded-[6px] bg-[#191817]/80 border border-white/10">
              <p className="font-editorial text-[19px] text-[var(--stage-ink)]">
                The stage is yours.
              </p>
              <p className="text-[12px] text-[var(--stage-muted)] mt-0.5">
                Record a line or select an audio file to begin your performance.
              </p>
            </div>
          </div>
        )}

        {/* Restrained Processing State */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-20 bg-[#191817]/85 flex flex-col items-center justify-center gap-2 px-6 text-center"
          >
            <p className="font-editorial text-[22px] text-[var(--stage-ink)]">{loadingStage}</p>
            <p className="text-[12.5px] text-[var(--stage-muted)] max-w-sm">{stageHelper}</p>
          </div>
        )}

        {/* Minimal Lower Timecode & Terracotta Timeline */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 sm:px-5 pb-3.5 pt-8 bg-gradient-to-t from-[#191817] via-[#191817]/75 to-transparent flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.12em]">
            <span className="text-[var(--stage-ink)]/90">
              {formatTimecode(playbackTime)}
              <span className="text-[var(--stage-muted)] mx-2">|</span>
              <span className="text-[var(--stage-muted)]">
                {isDemo ? 'Demo preview' : hasResult ? 'Directed delivery' : 'Standby'}
              </span>
            </span>
            {hasResult && (
              <span className="text-[var(--stage-muted)] hidden sm:inline">
                {currentEmotion}
              </span>
            )}
          </div>
          <div className="w-full h-[2px] bg-white/15 overflow-hidden">
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${hasResult && !isDemo ? progress * 100 : 0}%`,
                backgroundColor: 'var(--accent-terracotta)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Directly Beneath Stage: Real Generated Audio Bar vs Honest Demo Strip */}
      {enhancedAudioUrl && !isDemo && (
        <div
          className={`rounded-[8px] border px-4 py-3 flex flex-col xl:flex-row xl:items-center gap-3 ${
            isFullscreen
              ? 'border-white/15 bg-[var(--stage-surface)] text-[var(--stage-ink)]'
              : 'border-[var(--divider)] bg-[var(--surface-paper)]'
          }`}
        >
          <div className="flex-1 min-w-0">
            <AudioWaveform
              src={enhancedAudioUrl}
              peaks={enhancedPeaks}
              durationSec={enhancedDurationSec}
              externalAudioRef={enhancedAudioRef}
              onTimeUpdate={onPlaybackTimeUpdate}
              onPlayStateChange={onPlaybackStateChange}
              label="Enhanced performance audio"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 xl:pl-3 xl:border-l xl:border-[var(--divider)]">
            <button
              type="button"
              onClick={onReplayAvatar}
              className="btn-secondary !min-h-[36px] !text-[12px]"
              title="Replay audio synchronized with the avatar animation (R)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay
            </button>
            <a
              href={enhancedAudioUrl}
              download="aivora_enhanced_dialogue.wav"
              className="btn-secondary !min-h-[36px] !text-[12px] no-underline"
            >
              <Download className="w-3.5 h-3.5" />
              WAV
            </a>
          </div>
        </div>
      )}

      {isDemo && hasResult && !isFullscreen && (
        <div className="rounded-[8px] border border-[var(--divider)] bg-[var(--surface-sand)]/65 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-[var(--state-notice)]">
              Interactive demo preview
            </p>
            <p className="text-[12.5px] text-[var(--ink-secondary)] mt-0.5">
              Uses browser speech synthesis — not Cartesia audio, lip-sync WAV, or downloadable output.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDemoSpeech}
            className="btn-secondary !min-h-[38px] !text-[12.5px] shrink-0"
          >
            {demoSpeaking ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                Stop preview
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
                Play preview
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
