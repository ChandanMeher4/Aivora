import { useState } from 'react';
import { Mic, RotateCcw, Square, Upload, X } from 'lucide-react';
import { EMOTION_MARKER_COLORS, formatBytes, formatDuration } from '../../lib/audio.js';
import { DEMO_PERFORMANCES } from '../../lib/demos.js';
import { getDemoPath } from '../../hooks/useAppRoute.js';
import AudioWaveform from './AudioWaveform.jsx';

const VU_BARS = 18;

export default function SourcePanel({
  isConnected,
  requiresVerification,
  isRecording,
  elapsedSec,
  maxSeconds,
  maxBytes,
  audioLevel,
  loading,
  transcript,
  originalEmotion,
  originalAudioUrl,
  originalPeaks,
  originalDurationSec,
  uploadedFileMeta,
  language,
  languages,
  onLanguageChange,
  voiceId,
  voices,
  onVoiceChange,
  useVoiceClone,
  onToggleRecord,
  onFileSelect,
  onClearFile,
  onCancel,
  onSelectDemo,
  isDemo,
}) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (loading || isRecording) return;
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  };

  const emotionColor = EMOTION_MARKER_COLORS[originalEmotion] || 'var(--ink-muted)';
  const maxMb = Math.round(maxBytes / (1024 * 1024));

  return (
    <aside
      aria-label="Audio source panel"
      onDragOver={(e) => {
        e.preventDefault();
        if (!loading && !isRecording) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-[8px] border p-5 sm:p-6 flex flex-col gap-6 transition-colors ${
        isDragging ? 'border-[var(--accent-terracotta)] bg-[var(--accent-terracotta-soft)]' : 'border-[var(--divider)] bg-[var(--surface-paper)]'
      }`}
    >
      {/* Heading */}
      <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-[var(--divider)]">
        <div>
          <h2 className="font-editorial text-[26px] font-medium tracking-[-0.02em] leading-none text-[var(--ink)]">
            The source
          </h2>
          <p className="meta-label mt-1.5">Original recording</p>
        </div>
        <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
          {isRecording
            ? `${formatDuration(elapsedSec)} / ${formatDuration(maxSeconds)}`
            : `max ${maxSeconds}s`}
        </span>
      </div>

      {/* Live Recording VU Ladder vs Static Actions */}
      <div className="flex flex-col gap-3">
        {isRecording && (
          <div
            aria-label={`Live microphone level ${Math.round(audioLevel * 100)} percent`}
            className="h-9 px-3 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-ivory)] flex items-center gap-[3px]"
          >
            {Array.from({ length: VU_BARS }).map((_, i) => {
              const threshold = (i + 1) / VU_BARS;
              const active = audioLevel >= threshold * 0.88;
              return (
                <span
                  key={i}
                  className="flex-1 h-4 rounded-[1px] transition-colors duration-75"
                  style={{
                    backgroundColor: active
                      ? i > VU_BARS * 0.72
                        ? 'var(--state-error)'
                        : 'var(--accent-terracotta)'
                      : 'var(--divider)',
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleRecord}
            disabled={loading || (!isConnected && !isRecording)}
            aria-label={isRecording ? 'Stop recording' : 'Record voice'}
            className={`${isRecording ? 'btn-accent' : 'btn-primary'} flex-1 min-h-[44px]`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop · {formatDuration(elapsedSec)}
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                Record line
              </>
            )}
          </button>

          {loading ? (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel processing"
              className="btn-secondary min-h-[44px] !px-3.5 text-[var(--state-error)] border-[var(--state-error)]/40"
            >
              Cancel
            </button>
          ) : (
            <label
              className={`btn-secondary min-h-[44px] !px-3.5 ${
                isRecording || !isConnected ? 'opacity-45 pointer-events-none' : 'cursor-pointer'
              }`}
              title={`Upload WAV, MP3, WebM, OGG, FLAC, or M4A (max ${maxMb} MB / ${maxSeconds}s)`}
            >
              <Upload className="w-4 h-4" />
              <span>Upload</span>
              <input
                type="file"
                accept="audio/mp3,audio/mpeg,audio/wav,audio/webm,audio/mp4,audio/m4a,audio/ogg,audio/flac"
                className="sr-only"
                aria-label="Upload audio file"
                disabled={loading || isRecording || !isConnected}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onFileSelect(file);
                }}
              />
            </label>
          )}
        </div>

        <p className="text-[11.5px] text-[var(--ink-muted)] leading-[1.45]">
          {isDragging
            ? 'Drop audio file to process.'
            : !isConnected
            ? requiresVerification
              ? 'Complete the verification check to enable live recording and upload.'
              : 'Live API unavailable. Sample performances remain open below.'
            : `Drop or upload WAV, MP3, WebM, M4A, OGG, or FLAC · up to ${maxMb} MiB / ${maxSeconds}s. Space to record.`}
        </p>

        {/* Uploaded File Metadata */}
        {uploadedFileMeta && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] bg-[var(--surface-sand)] border border-[var(--divider)]">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[var(--ink)] truncate">{uploadedFileMeta.name}</p>
              <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                {formatBytes(uploadedFileMeta.size)}
                {originalDurationSec > 0 ? ` · ${formatDuration(originalDurationSec)}` : ''}
              </p>
            </div>
            {!loading && (
              <button
                type="button"
                onClick={onClearFile}
                aria-label="Remove uploaded file"
                className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] rounded-[4px]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Original Audio Real Waveform Player */}
      {originalAudioUrl && (
        <div className="pt-4 border-t border-[var(--divider)]">
          <AudioWaveform
            src={originalAudioUrl}
            peaks={originalPeaks}
            durationSec={originalDurationSec}
            label="Original audio"
            compact
          />
        </div>
      )}

      {/* Editorial Transcript Block */}
      <div className="pt-4 border-t border-[var(--divider)] flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="meta-label">{transcript ? (isDemo ? 'Sample transcript' : 'Transcribed') : 'Transcript'}</span>
          {originalEmotion && (
            <span
              className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.08em]"
              style={{ color: emotionColor }}
              title="Detected interpretation of the original delivery"
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: emotionColor }}
                aria-hidden="true"
              />
              {originalEmotion}
            </span>
          )}
        </div>

        {loading && !transcript ? (
          <div className="space-y-2 py-1" aria-label="Transcribing audio">
            <div className="editorial-skeleton h-4 w-full" />
            <div className="editorial-skeleton h-4 w-4/5" />
          </div>
        ) : transcript ? (
          <blockquote className="m-0 font-editorial italic text-[19px] leading-[1.45] text-[var(--ink)]">
            “{transcript}”
          </blockquote>
        ) : (
          <p className="text-[13px] text-[var(--ink-muted)] leading-[1.55]">
            Your spoken words will appear here after transcription, alongside a restrained reading of the original tone.
          </p>
        )}
      </div>

      {/* Voice & Language Settings */}
      <div className="pt-4 border-t border-[var(--divider)] flex flex-col gap-3">
        <div>
          <label htmlFor="aivora-voice-select" className="meta-label block mb-1.5">
            Voice
          </label>
          <select
            id="aivora-voice-select"
            value={voiceId}
            onChange={(e) => onVoiceChange(e.target.value)}
            disabled={loading || isRecording || useVoiceClone}
            className="editorial-select"
          >
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} ({v.gender})
              </option>
            ))}
          </select>
          {useVoiceClone && (
            <p className="text-[11px] text-[var(--ink-muted)] mt-1">
              Disabled while XTTS voice cloning is active.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="aivora-lang-select" className="meta-label block mb-1.5">
            Language
          </label>
          <select
            id="aivora-lang-select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            disabled={loading || isRecording}
            className="editorial-select"
          >
            {languages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quiet Sample Performance Text Links */}
      <div className="pt-4 border-t border-[var(--divider)]">
        <p className="meta-label mb-2.5">Sample performances</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {DEMO_PERFORMANCES.map((demo) => {
            const path = getDemoPath(demo.id);
            return (
              <a
                key={demo.id}
                href={path}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectDemo(demo);
                }}
                className="text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--accent-terracotta)] underline underline-offset-4 decoration-[var(--divider-strong)] hover:decoration-[var(--accent-terracotta)] transition-colors inline-flex items-center gap-1"
              >
                {demo.label}
              </a>
            );
          })}
        </div>
        {originalAudioUrl && !loading && (
          <button
            type="button"
            onClick={onClearFile}
            className="mt-4 btn-ghost !px-0 text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-transparent"
          >
            <RotateCcw className="w-3 h-3" />
            Clear current take
          </button>
        )}
      </div>
    </aside>
  );
}
