import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { TalkingHead } from '@met4citizen/talkinghead';
import { AVATAR_URL } from '../../config/env.js';
import { buildLipSyncTimeline } from '../../lib/lipSync.js';

const CinemaAvatar = forwardRef(function CinemaAvatar({ onReady, onLoadError }, ref) {
  const containerRef = useRef(null);
  const headRef = useRef(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    let instance = null;

    const init = async () => {
      try {
        instance = new TalkingHead(container, {
          ttsEndpoint: 'x',
          cameraView: 'upper',
          cameraRotateEnable: true,
        });
        if (cancelled) {
          instance.stop?.();
          instance.renderer?.dispose?.();
          return;
        }

        headRef.current = instance;
        await instance.showAvatar({
          url: AVATAR_URL,
          body: 'F',
          avatarMood: 'neutral',
          lipsyncLang: 'en',
        });

        if (cancelled) return;
        setStatus('ready');
        onReady?.();
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          onLoadError?.(err);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      const active = headRef.current || instance;
      headRef.current = null;
      if (active) {
        try {
          active.stopSpeaking?.();
          active.stop?.();
          active.renderer?.dispose?.();
          active.audioCtx?.close?.().catch?.(() => {});
        } catch {
          // Best-effort cleanup
        }
      }
      container.replaceChildren();
    };
  }, [onReady, onLoadError]);

  useImperativeHandle(ref, () => ({
    getHead: () => headRef.current,
    setMood: (mood) => {
      try {
        headRef.current?.setMood(mood || 'neutral');
      } catch {
        // Ignore if still loading
      }
    },
    playGesture: (gesture) => {
      try {
        headRef.current?.playGesture(gesture);
      } catch {
        // Ignore unsupported gesture names
      }
    },
    stopSpeaking: () => {
      try {
        headRef.current?.stopSpeaking?.();
      } catch {
        // Ignore if idle
      }
    },
    resumeAudioContext: async () => {
      const ctx = headRef.current?.audioCtx;
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
    },
    speakFloat32: async (float32, sampleRate, text, mood, serverTimestamps = null) => {
      const head = headRef.current;
      if (!head || !float32 || float32.length === 0) return;

      const ctx = head.audioCtx;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      head.stopSpeaking?.();

      const audioBuffer = ctx.createBuffer(1, float32.length, sampleRate);
      audioBuffer.copyToChannel(float32, 0);

      const durationMs = (audioBuffer.length / audioBuffer.sampleRate) * 1000;
      const timeline = buildLipSyncTimeline(text, durationMs, serverTimestamps);

      head.speakAudio(
        {
          audio: audioBuffer,
          words: timeline.words,
          wtimes: timeline.wtimes,
          wdurations: timeline.wdurations,
        },
        { lipsyncLang: 'en' },
      );

      if (mood) head.setMood(mood);
    },
  }));

  return (
    <div className="relative w-full h-full">
      <div
        ref={containerRef}
        className="w-full h-full absolute inset-0"
        aria-label="Interactive 3D Avatar"
      />
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[var(--stage-muted)]">
            Loading 3D avatar…
          </span>
        </div>
      )}
    </div>
  );
});

export default CinemaAvatar;
