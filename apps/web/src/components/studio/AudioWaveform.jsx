import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { formatDuration } from '../../lib/audio.js';

/**
 * Sample-based interactive audio waveform player.
 * Uses real decoded peak bars (never decorative fake waves) with click/keyboard seeking.
 */
export default function AudioWaveform({
  src,
  peaks = [],
  durationSec = 0,
  label = 'Audio playback',
  compact = false,
  playbackTime: controlledTime,
  onTimeUpdate,
  onPlayStateChange,
  externalAudioRef,
}) {
  const internalRef = useRef(null);
  const audioRef = externalAudioRef || internalRef;

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSec || 0);
  const [muted, setMuted] = useState(false);
  const [prevSrc, setPrevSrc] = useState(src);

  if (prevSrc !== src) {
    setPrevSrc(src);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(durationSec || 0);
  }

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const handleLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handleTime = () => {
      setCurrentTime(audio.currentTime);
      onTimeUpdate?.(audio.currentTime, audio.duration || durationSec || 0);
    };
    const handlePlay = () => {
      setIsPlaying(true);
      onPlayStateChange?.(true);
    };
    const handlePause = () => {
      setIsPlaying(false);
      onPlayStateChange?.(false);
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      onPlayStateChange?.(false);
      onTimeUpdate?.(0, audio.duration || durationSec || 0);
    };

    audio.addEventListener('loadedmetadata', handleLoaded);
    audio.addEventListener('timeupdate', handleTime);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoaded);
      audio.removeEventListener('timeupdate', handleTime);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [audioRef, durationSec, onPlayStateChange, onTimeUpdate, src]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    if (audio.paused) {
      await audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setMuted(audio.muted);
  };

  const seekToRatio = (ratio) => {
    const audio = audioRef.current;
    const total = Number.isFinite(audio?.duration) && audio.duration > 0 ? audio.duration : duration;
    if (!audio || !total) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    audio.currentTime = clamped * total;
    setCurrentTime(audio.currentTime);
    onTimeUpdate?.(audio.currentTime, total);
  };

  const handleTrackClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    seekToRatio((e.clientX - rect.left) / rect.width);
  };

  const handleTrackKeyDown = (e) => {
    const total = duration || durationSec || 0;
    if (!total) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekToRatio((currentTime + 1) / total);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekToRatio((currentTime - 1) / total);
    } else if (e.key === 'Home') {
      e.preventDefault();
      seekToRatio(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      seekToRatio(1);
    }
  };

  const displayTime = Number.isFinite(controlledTime) ? controlledTime : currentTime;
  const effectiveDuration = duration || durationSec || 0;
  const progress = effectiveDuration > 0 ? Math.max(0, Math.min(1, displayTime / effectiveDuration)) : 0;
  const barHeightMax = compact ? 28 : 34;

  return (
    <div className="flex items-center gap-3 w-full" aria-label={label}>
      <audio ref={audioRef} src={src || undefined} preload="metadata" className="hidden" />

      <button
        type="button"
        onClick={togglePlay}
        disabled={!src}
        aria-label={isPlaying ? `Pause ${label}` : `Play ${label}`}
        className="w-9 h-9 min-w-[36px] shrink-0 rounded-full inline-flex items-center justify-center bg-[var(--ink)] text-[var(--surface-paper)] hover:bg-[#3A342D] disabled:opacity-40 transition-colors cursor-pointer"
      >
        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>

      {/* Seekable Sample Waveform */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Seek ${label}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(effectiveDuration)}
        aria-valuenow={Math.round(currentTime)}
        onClick={handleTrackClick}
        onKeyDown={handleTrackKeyDown}
        className="flex-1 min-w-0 flex items-center gap-[2px] cursor-pointer py-1.5 relative group"
        style={{ height: barHeightMax + 12 }}
      >
        {peaks.length > 0 ? (
          peaks.map((amp, i) => {
            const barRatio = i / Math.max(1, peaks.length - 1);
            const played = barRatio <= progress;
            return (
              <span
                key={i}
                className="flex-1 rounded-[1px] transition-colors duration-75"
                style={{
                  height: `${Math.max(3, Math.round(amp * barHeightMax))}px`,
                  backgroundColor: played ? 'var(--accent-terracotta)' : 'var(--divider-strong)',
                }}
              />
            );
          })
        ) : (
          <div className="w-full h-[2px] bg-[var(--divider)] relative">
            <div
              className="h-full"
              style={{
                width: `${progress * 100}%`,
                backgroundColor: 'var(--accent-terracotta)',
              }}
            />
          </div>
        )}
      </div>

      <span className="font-mono-tech text-[11px] text-[var(--ink-muted)] shrink-0 whitespace-nowrap">
        {formatDuration(displayTime)} / {formatDuration(effectiveDuration)}
      </span>

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-[5px] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-sand)] transition-colors"
      >
        {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}
