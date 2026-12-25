import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { TalkingHead } from '@met4citizen/talkinghead';
import { LipsyncEn } from '@met4citizen/talkinghead/modules/lipsync-en.mjs';
import { AVATAR_URL } from '../../config/env.js';
import { buildLipSyncTimeline } from '../../lib/lipSync.js';

const lipsyncEn = new LipsyncEn();

const VISEME_NAMES = [
  'aa', 'E', 'I', 'O', 'U', 'PP', 'SS', 'TH', 'DD', 'FF', 'kk', 'nn', 'RR', 'CH', 'sil',
];

/**
 * Expand word-level timing ({ words, wtimes, wdurations }) into precise
 * Oculus viseme events using the statically bundled LipsyncEn processor.
 */
function compileVisemeEvents(text, durationMs, serverTimestamps = null) {
  const timeline = buildLipSyncTimeline(text, durationMs, serverTimestamps);
  const events = [];

  for (let i = 0; i < timeline.words.length; i++) {
    const rawWord = timeline.words[i];
    const wordStart = timeline.wtimes[i];
    const wordDur = Math.max(50, timeline.wdurations[i] || 180);

    const processed = lipsyncEn.preProcessText(rawWord);
    if (!processed) continue;

    const val = lipsyncEn.wordsToVisemes(processed);
    if (!val?.visemes?.length) continue;

    const dTotal = val.times[val.visemes.length - 1] + val.durations[val.visemes.length - 1];
    if (dTotal <= 0) continue;

    for (let j = 0; j < val.visemes.length; j++) {
      const viseme = val.visemes[j];
      const startMs = wordStart + (val.times[j] / dTotal) * wordDur;
      const segDur = (val.durations[j] / dTotal) * wordDur;
      events.push({
        viseme,
        startMs,
        endMs: startMs + Math.max(35, segDur),
        weight: viseme === 'PP' || viseme === 'FF' ? 0.92 : 0.72,
      });
    }
  }

  return events;
}

const CinemaAvatar = forwardRef(function CinemaAvatar({ onReady, onLoadError }, ref) {
  const containerRef = useRef(null);
  const headRef = useRef(null);
  const visemesRef = useRef([]);
  const activeVisemeRef = useRef(null);
  const statusRef = useRef('loading');
  const callbacksRef = useRef({ onReady, onLoadError });

  useEffect(() => {
    callbacksRef.current = { onReady, onLoadError };
  }, [onReady, onLoadError]);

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
          // Disable dynamic string import() that Vite drops in prod builds; register LipsyncEn directly.
          lipsyncModules: [],
          lipsyncLang: 'en',
        });
        instance.lipsync.en = lipsyncEn;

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
        statusRef.current = 'ready';
        callbacksRef.current.onReady?.();
      } catch (err) {
        if (!cancelled) {
          statusRef.current = 'error';
          callbacksRef.current.onLoadError?.(err);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      const active = headRef.current || instance;
      headRef.current = null;
      statusRef.current = 'idle';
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
  }, []);

  useImperativeHandle(ref, () => {
    const clearLips = () => {
      const head = headRef.current;
      if (!head) return;
      for (const name of VISEME_NAMES) {
        head.setValue?.(`viseme_${name}`, 0, 75);
      }
      activeVisemeRef.current = null;
    };

    return {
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
          clearLips();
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
      /**
       * Pre-compile word timings into Oculus viseme events for frame-locked sync with <audio>.
       */
      prepareLipSync: (text, durationSec, serverTimestamps = null) => {
        if (!text || !durationSec || durationSec <= 0) {
          visemesRef.current = [];
          return;
        }
        visemesRef.current = compileVisemeEvents(text, durationSec * 1000, serverTimestamps);
      },
      /**
       * Called smoothly via rAF from the single <audio> playback clock.
       * Works identically for Play, Pause, Seek, Replay, live takes, and demos.
       */
      syncAtTime: (timeSec, isPlaying, amplitude = 0) => {
        const head = headRef.current;
        if (!head || statusRef.current !== 'ready') return;

        if (!isPlaying) {
          if (activeVisemeRef.current !== null) clearLips();
          return;
        }

        const ms = timeSec * 1000;
        const events = visemesRef.current;
        let match = null;
        for (let i = 0; i < events.length; i++) {
          const ev = events[i];
          if (ms >= ev.startMs && ms <= ev.endMs) {
            match = ev;
            break;
          }
        }

        const nextName = match ? match.viseme : amplitude > 0.14 ? 'aa' : 'sil';
        const nextWeight = match
          ? Math.max(0.45, Math.min(1, match.weight * (0.7 + amplitude * 0.55)))
          : amplitude > 0.14
          ? Math.min(0.65, amplitude * 0.85)
          : 0;

        const prevName = activeVisemeRef.current;
        if (prevName !== nextName) {
          if (prevName) {
            head.setValue?.(`viseme_${prevName}`, 0, 55);
          }
          head.setValue?.(`viseme_${nextName}`, nextWeight, 40);
          activeVisemeRef.current = nextName;
        } else if (nextName !== 'sil') {
          head.setValue?.(`viseme_${nextName}`, nextWeight, 40);
        }
      },
      speakWithHandsOnce: () => {
        try {
          headRef.current?.lookAtCamera?.(400);
          headRef.current?.speakWithHands?.();
        } catch {
          // Non-critical gesture polish
        }
      },
    };
  });

  return (
    <div className="relative w-full h-full">
      <div
        ref={containerRef}
        className="w-full h-full absolute inset-0"
        aria-label="Interactive 3D Avatar"
      />
    </div>
  );
});

export default CinemaAvatar;
