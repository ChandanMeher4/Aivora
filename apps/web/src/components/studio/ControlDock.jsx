import { AudioLines, Globe, Mic, Square, Upload, XCircle } from 'lucide-react';

export default function ControlDock({
  isConnected,
  requiresVerification = false,
  isRecording,
  elapsedSec,
  maxSeconds,
  audioLevel,
  loading,
  language,
  languages,
  onLanguageChange,
  voiceId,
  voices = [],
  onVoiceChange,
  useVoiceClone = false,
  onToggleRecord,
  onFileUpload,
  onCancel,
}) {
  return (
    <section
      aria-label="Audio input controls"
      className="glass-panel rounded-3xl p-6 sm:p-7 max-w-2xl w-full mx-auto flex flex-col items-center gap-5"
    >
      <div className="flex items-center justify-center gap-6 sm:gap-10">
        {/* Record Button with live VU ring */}
        <div className="flex flex-col items-center gap-2.5">
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-red-500/35 pointer-events-none transition-transform duration-75"
                style={{ transform: `scale(${1.12 + audioLevel * 0.45})` }}
              />
            )}
            <button
              type="button"
              onClick={onToggleRecord}
              disabled={loading || (!isConnected && !isRecording)}
              aria-label={isRecording ? 'Stop recording' : 'Start voice recording'}
              className={`relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center ${
                isRecording
                  ? 'skeuo-btn-recording'
                  : loading || !isConnected
                  ? 'skeuo-btn opacity-50 cursor-not-allowed'
                  : 'skeuo-btn skeuo-btn-accent cursor-pointer'
              }`}
            >
              {isRecording ? (
                <Square className="w-7 h-7 fill-white text-white" />
              ) : (
                <Mic className="w-8 h-8 text-white" />
              )}
            </button>
          </div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
            {isRecording ? `${elapsedSec}s / ${maxSeconds}s` : 'Record'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="w-px h-7 bg-white/10" />
          <span className="text-[10px] font-bold tracking-widest text-gray-500 uppercase">OR</span>
          <div className="w-px h-7 bg-white/10" />
        </div>

        {/* Upload Button */}
        <div className="flex flex-col items-center gap-2.5">
          <label
            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center ${
              loading || isRecording || !isConnected
                ? 'skeuo-btn opacity-50 cursor-not-allowed'
                : 'skeuo-btn cursor-pointer'
            }`}
          >
            <Upload className="w-7 h-7 text-gray-300" />
            <input
              type="file"
              accept="audio/mp3,audio/mpeg,audio/wav,audio/webm,audio/mp4,audio/m4a,audio/ogg,audio/flac"
              className="sr-only"
              aria-label="Upload audio file"
              onChange={onFileUpload}
              disabled={loading || isRecording || !isConnected}
            />
          </label>
          <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Upload</span>
        </div>

        {loading && (
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel processing"
              className="w-16 h-16 rounded-full border border-red-500/35 bg-red-950/50 hover:bg-red-900/60 flex items-center justify-center text-red-300 transition"
            >
              <XCircle className="w-6 h-6" />
            </button>
            <span className="text-[11px] font-bold uppercase tracking-widest text-red-300">Cancel</span>
          </div>
        )}
      </div>

      {/* Bottom status + language picker */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
        <div className="flex items-center gap-2.5 text-xs text-gray-300">
          <span
            className={`w-2 h-2 rounded-full ${
              !isConnected
                ? 'bg-amber-400 animate-pulse'
                : isRecording
                ? 'bg-red-400 animate-pulse'
                : loading
                ? 'bg-purple-400 animate-pulse'
                : 'bg-emerald-400'
            }`}
          />
          <span>
            {!isConnected
              ? requiresVerification
                ? 'Complete the verification check above to connect.'
                : 'Backend offline — you can still run interactive demos.'
              : isRecording
              ? 'Capturing voice… click Stop when done.'
              : loading
              ? 'AIvora pipeline running…'
              : `Ready • max ${maxSeconds}s / 10 MB`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {voices.length > 0 && (
            <label
              className="flex items-center gap-2 text-xs text-gray-400"
              title={useVoiceClone ? 'Disabled while XTTS voice cloning is active' : 'Select Cartesia voice'}
            >
              <AudioLines className="w-3.5 h-3.5 text-purple-300" />
              <span className="sr-only">Voice</span>
              <select
                value={voiceId}
                onChange={(e) => onVoiceChange(e.target.value)}
                disabled={loading || isRecording || useVoiceClone}
                className="bg-black/60 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-gray-200 focus:border-purple-400 disabled:opacity-50"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} ({v.gender})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex items-center gap-2 text-xs text-gray-400">
            <Globe className="w-3.5 h-3.5 text-purple-300" />
            <span className="sr-only">Language</span>
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              disabled={loading || isRecording}
              className="bg-black/60 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-gray-200 focus:border-purple-400"
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
