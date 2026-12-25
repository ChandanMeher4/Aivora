import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { TalkingHead } from '@met4citizen/talkinghead';
import { LipsyncEn } from '@met4citizen/talkinghead/modules/lipsync-en.mjs';
import { AVATAR_URL } from '../../config/env.js';
import { buildLipSyncTimeline } from '../../lib/lipSync.js';

const lipsyncEn = new LipsyncEn();

const VISEME_NAMES = [
  'aa', 'E', 'I', 'O', 'U', 'PP', 'SS', 'TH', 'DD', 'FF', 'kk', 'nn', 'RR', 'CH', 'sil',
];

const OPEN_VISEMES = {
  aa: 1.0,
  O: 0.92,
  E: 0.86,
  I: 0.76,
  U: 0.82,
  CH: 0.52,
  RR: 0.48,
};

const VISEME_PEAKS = {
  aa: 0.95,
  O: 0.92,
  E: 0.88,
  I: 0.8,
  U: 0.84,
  PP: 0.95,
  FF: 0.92,
  TH: 0.72,
  DD: 0.7,
  kk: 0.68,
  CH: 0.76,
  SS: 0.66,
  nn: 0.65,
  RR: 0.72,
  sil: 0,
};

// Mood baselines (e.g. angry/frustrated) include lip-clamping shapes that fight speech articulation.
// Relax them gently via TalkingHead's `realtime` channel ONLY while actively speaking.
const SPEECH_RELAX_TARGETS = [
  'mouthClose',
  'mouthPressLeft',
  'mouthPressRight',
  'mouthRollLower',
  'mouthRollUpper',
  'mouthShrugLower',
  'jawForward',
];

/**
 * Expand word-level timing ({ words, wtimes, wdurations }) into Oculus viseme events
 * using the statically bundled LipsyncEn processor.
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
        endMs: startMs + Math.max(40, segDur),
        weight: VISEME_PEAKS[viseme] ?? 0.72,
      });
    }
  }

  return events;
}

function writeRealtimeMorph(head, key, value) {
  const mt = head?.mtAvatar?.[key];
  if (!mt) return;
  mt.realtime = value;
  mt.needsUpdate = true;
}

function releaseRealtimeMorph(head, key, hardZero = false) {
  const mt = head?.mtAvatar?.[key];
  if (!mt) return;
  mt.realtime = null;
  if (hardZero) {
    mt.value = 0;
    mt.applied = 0;
    if (mt.ms && mt.is) {
      for (let i = 0; i < mt.ms.length; i++) {
        mt.ms[i][mt.is[i]] = 0;
      }
    }
  }
  mt.needsUpdate = true;
}

const CinemaAvatar = forwardRef(function CinemaAvatar({ onReady, onLoadError, lipSyncData = null }, ref) {
  const containerRef = useRef(null);
  const headRef = useRef(null);
  const visemesRef = useRef([]);
  const weightsRef = useRef({});
  const jawWeightRef = useRef(0);
  const lastSyncTimeRef = useRef(null);
  const isSpeakingMorphRef = useRef(false);
  const statusRef = useRef('loading');
  const callbacksRef = useRef({ onReady, onLoadError });

  useEffect(() => {
    callbacksRef.current = { onReady, onLoadError };
  }, [onReady, onLoadError]);

  // Compile visemes whenever script/duration/timestamps change — immune to lazy-mount races
  useEffect(() => {
    if (lipSyncData?.text && lipSyncData?.durationSec > 0) {
      visemesRef.current = compileVisemeEvents(
        lipSyncData.text,
        lipSyncData.durationSec * 1000,
        lipSyncData.timestamps || null,
      );
    } else {
      visemesRef.current = [];
    }
  }, [lipSyncData]);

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
      weightsRef.current = {};
      jawWeightRef.current = 0;
      lastSyncTimeRef.current = null;
      isSpeakingMorphRef.current = false;
      if (!head) return;

      for (const name of VISEME_NAMES) {
        releaseRealtimeMorph(head, `viseme_${name}`, true);
      }
      releaseRealtimeMorph(head, 'jawOpen', true);
      releaseRealtimeMorph(head, 'mouthOpen', true);
      for (const key of SPEECH_RELAX_TARGETS) {
        releaseRealtimeMorph(head, key, false);
      }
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
      prepareLipSync: (text, durationSec, serverTimestamps = null) => {
        if (!text || !durationSec || durationSec <= 0) {
          visemesRef.current = [];
          return;
        }
        visemesRef.current = compileVisemeEvents(text, durationSec * 1000, serverTimestamps);
      },
      /**
       * Frame-locked lip-sync driven straight from <audio>.currentTime via TalkingHead's
       * zero-lag `realtime` morph channel (bypasses `setValue`'s sluggish 0.01/s² inertia).
       */
      syncAtTime: (timeSec, isPlaying, amplitude = 0) => {
        const head = headRef.current;
        if (!head || statusRef.current !== 'ready') return;

        if (!isPlaying) {
          if (isSpeakingMorphRef.current || lastSyncTimeRef.current !== null) {
            clearLips();
          }
          return;
        }

        const nowMs = performance.now();
        const dtMs = lastSyncTimeRef.current === null
          ? 24
          : Math.max(4, Math.min(80, nowMs - lastSyncTimeRef.current));
        lastSyncTimeRef.current = nowMs;
        isSpeakingMorphRef.current = true;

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

        const amp = Math.max(0, Math.min(1, amplitude));
        const targets = {};

        if (match && match.viseme !== 'sil') {
          // Speak clearly even on quiet syllables; amplify naturally on loud peaks
          const scaled = Math.max(0.55, Math.min(1, match.weight * (0.76 + amp * 0.34)));
          targets[match.viseme] = scaled;
        } else if (amp > 0.09) {
          // Amplitude-driven fallback for non-English scripts or short inter-syllable gaps
          const pulse = 0.5 + 0.5 * Math.sin(timeSec * 16.5);
          targets[pulse > 0.55 ? 'aa' : 'O'] = Math.min(0.88, 0.25 + amp * 0.68);
        }

        // Fast attack / smooth release so mouths visibly hit open vowels within ~25ms
        const attackAlpha = 1 - Math.exp(-dtMs / 20);
        const releaseAlpha = 1 - Math.exp(-dtMs / 44);
        const curWeights = weightsRef.current;
        let jawTarget = 0;

        for (let i = 0; i < VISEME_NAMES.length; i++) {
          const name = VISEME_NAMES[i];
          if (name === 'sil') continue;
          const target = targets[name] || 0;
          const prev = curWeights[name] || 0;
          const alpha = target > prev ? attackAlpha : releaseAlpha;
          let next = prev + (target - prev) * alpha;
          if (next < 0.008 && target === 0) next = 0;
          curWeights[name] = next;

          writeRealtimeMorph(head, `viseme_${name}`, next);

          const openScale = OPEN_VISEMES[name];
          if (openScale) {
            jawTarget = Math.max(jawTarget, next * openScale);
          }
        }

        // Reinforce open vowels subtly with jawOpen so mouth opening reads clearly in every mood
        const prevJaw = jawWeightRef.current;
        const jawGoal = Math.min(0.58, jawTarget * 0.44 + amp * 0.14);
        const jawAlpha = jawGoal > prevJaw ? attackAlpha : releaseAlpha;
        let nextJaw = prevJaw + (jawGoal - prevJaw) * jawAlpha;
        if (nextJaw < 0.008 && jawGoal === 0) nextJaw = 0;
        jawWeightRef.current = nextJaw;
        writeRealtimeMorph(head, 'jawOpen', nextJaw);

        // Relax mood-baseline lip clamps (like angry's mouthRollLower/jawForward) proportional to openness
        const relaxFactor = Math.max(0, 1 - Math.min(1, jawTarget * 1.4 + amp * 0.5));
        for (let i = 0; i < SPEECH_RELAX_TARGETS.length; i++) {
          const key = SPEECH_RELAX_TARGETS[i];
          const mt = head.mtAvatar?.[key];
          if (!mt) continue;
          const base = typeof mt.baseline === 'number' ? mt.baseline : 0;
          if (base > 0.01) {
            writeRealtimeMorph(head, key, base * relaxFactor);
          } else {
            writeRealtimeMorph(head, key, 0);
          }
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
