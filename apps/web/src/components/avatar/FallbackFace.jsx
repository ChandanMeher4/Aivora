import { useMemo } from 'react';

function clamp(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

function buildHarmonicRingPath({
  cx,
  cy,
  baseRadius,
  lobes,
  amplitude,
  phase,
  verticalBias,
  points = 96,
}) {
  const coords = [];
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * Math.PI * 2;
    const harmonic = Math.sin(theta * lobes + phase) * amplitude;
    const overtone = Math.cos(theta * (lobes + 3) - phase * 1.15) * (amplitude * 0.42);
    const flutter = Math.sin(theta * (lobes * 2 - 1) + phase * 1.7) * (amplitude * 0.18);
    const tilt = Math.sin(theta) * verticalBias;
    const r = baseRadius + harmonic + overtone + flutter;
    coords.push([cx + Math.cos(theta) * r, cy + Math.sin(theta) * (r + tilt)]);
  }

  let d = `M ${coords[0][0].toFixed(2)} ${coords[0][1].toFixed(2)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = ((prev[0] + curr[0]) / 2).toFixed(2);
    const midY = ((prev[1] + curr[1]) / 2).toFixed(2);
    d += ` Q ${prev[0].toFixed(2)} ${prev[1].toFixed(2)} ${midX} ${midY}`;
  }
  const last = coords[coords.length - 1];
  const first = coords[0];
  d += ` Q ${last[0].toFixed(2)} ${last[1].toFixed(2)} ${first[0].toFixed(2)} ${first[1].toFixed(2)} Z`;
  return d;
}

/**
 * "Acoustic Aperture" — studio condenser / optical-iris visualization driven
 * by static VAD vectors at rest and vivid real-time voice envelope energy during playback.
 */
export default function FallbackFace({
  vad,
  emotion = 'neutral',
  loading = false,
  isPlaying = false,
  liveAmplitude = 0,
  playbackTime = 0,
  variant = 'stage',
  size = 290,
}) {
  const v = clamp(Array.isArray(vad) ? vad[0] : vad?.valence, -1, 1);
  const a = clamp(Array.isArray(vad) ? vad[1] : vad?.arousal, -1, 1);
  const d = clamp(Array.isArray(vad) ? vad[2] : vad?.dominance, -1, 1);
  const amp = isPlaying ? clamp(liveAmplitude, 0, 1) : 0;

  const isStage = variant === 'stage';
  const ink = isStage ? '#EAE3D8' : '#28241F';
  const subtle = isStage ? 'rgba(234, 227, 216, 0.2)' : 'rgba(40, 36, 31, 0.18)';
  const subtleFine = isStage ? 'rgba(234, 227, 216, 0.09)' : 'rgba(40, 36, 31, 0.09)';
  const terracotta = '#C06E53';
  const warmTone = isPlaying
    ? `rgba(234, 227, 216, ${(0.08 + amp * 0.12).toFixed(2)})`
    : v >= 0
    ? 'rgba(234, 227, 216, 0.11)'
    : 'rgba(109, 103, 95, 0.15)';
  const accentFill = loading || isPlaying
    ? `rgba(169, 96, 73, ${(0.18 + amp * 0.34).toFixed(2)})`
    : 'rgba(169, 96, 73, 0.16)';

  const geometry = useMemo(() => {
    const intensity = (a + 1) / 2;
    const poise = (d + 1) / 2;
    const lobes = Math.round(3 + intensity * 5);
    const motionPhase = isPlaying ? playbackTime * (3.8 + intensity * 3.0) : 0;

    // Distinct, dramatic expansion when voice energy hits; calm geometry when paused or silent
    const waveEnergy = isPlaying ? 0.12 + amp * 1.15 : 0;
    const ampOuter = loading ? 1.5 : isPlaying ? 2.5 + intensity * 4 + waveEnergy * 16.5 : 2 + intensity * 6.5;
    const ampMid = loading ? 1.0 : isPlaying ? 2.0 + intensity * 3 + waveEnergy * 12.5 : 1.5 + intensity * 4.5;
    const outerRadius = isPlaying ? 58 + poise * 12 + amp * 20 : 58 + poise * 14;
    const midRadius = isPlaying ? 40 + poise * 9 + amp * 14 : 40 + poise * 10;
    const innerRadius = isPlaying ? 22 + poise * 4 + amp * 8.5 : 22 + poise * 5;
    const verticalBias = -v * 6;

    const outerPath = buildHarmonicRingPath({
      cx: 120,
      cy: 112,
      baseRadius: outerRadius,
      lobes,
      amplitude: ampOuter,
      phase: v * 1.4 + motionPhase,
      verticalBias,
    });
    const midPath = buildHarmonicRingPath({
      cx: 120,
      cy: 112,
      baseRadius: midRadius,
      lobes: Math.max(3, lobes - 1),
      amplitude: ampMid,
      phase: -v * 1.8 + 0.9 - motionPhase * 1.32,
      verticalBias: verticalBias * 0.65,
    });

    // Expanding acoustic ripple ring triggered smoothly along playback time during active speech
    const rippleCycle = (playbackTime * 1.45) % 1;
    const rippleRadius = outerRadius + 4 + rippleCycle * (22 + amp * 18);
    const rippleOpacity = isPlaying ? Math.max(0, (1 - rippleCycle) * (0.15 + amp * 0.65)) : 0;

    const ticks = Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const major = i % 6 === 0;
      const r1 = major ? 90 : 94;
      const barKick = isPlaying ? Math.abs(Math.sin(playbackTime * 6.5 + i * 0.9)) * amp * 6 : 0;
      const r2 = 99 + (major ? 2 + amp * 5 : barKick);
      return {
        x1: 120 + Math.cos(angle) * r1,
        y1: 112 + Math.sin(angle) * r1,
        x2: 120 + Math.cos(angle) * r2,
        y2: 112 + Math.sin(angle) * r2,
        major,
      };
    });

    // 15 vocal equalizer bars spanning the center aperture; taller & livelier when speaking
    const barCount = 15;
    const midIdx = (barCount - 1) / 2;
    const bars = Array.from({ length: barCount }, (_, i) => {
      const norm = (i - midIdx) / midIdx;
      const env = Math.max(0.24, 1 - Math.abs(norm) * 0.64);
      let height;
      if (isPlaying) {
        const fast = Math.abs(Math.sin(playbackTime * 12.5 + i * 0.78));
        const cross = Math.abs(Math.cos(playbackTime * 7.2 - i * 1.15));
        const dynamic = (0.35 + 0.65 * (0.62 * fast + 0.38 * cross)) * (amp * 46 + 4.5);
        height = Math.max(4, Math.min(54, (5 + dynamic) * env));
      } else {
        const staticWave = Math.sin(i * 1.35 + v * 2.8) * (2.5 + intensity * 3.5);
        height = Math.max(5, Math.min(28, (8 + intensity * 12 + poise * 4 + staticWave) * env));
      }
      return { x: 120 + norm * 25, h: height, active: isPlaying && amp > 0.2 && Math.abs(norm) < 0.45 + amp * 0.5 };
    });

    const orbit = isPlaying ? playbackTime * 2.4 : 0;
    const dotX = 120 + v * 26 + (isPlaying ? Math.cos(orbit) * amp * 8 : 0);
    const dotY = 112 - a * 26 + (isPlaying ? Math.sin(orbit) * amp * 8 : 0);

    return {
      outerPath,
      midPath,
      innerRadius,
      rippleRadius,
      rippleOpacity,
      ticks,
      bars,
      dotX,
      dotY,
    };
  }, [v, a, d, loading, isPlaying, amp, playbackTime]);

  const fmt = (n) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2));
  const transitionStyle = isPlaying ? undefined : { transition: 'd 380ms cubic-bezier(0.22, 1, 0.36, 1)' };

  return (
    <div
      role="img"
      aria-label={`Acoustic aperture visualizing ${emotion} emotion (valence ${fmt(v)}, arousal ${fmt(a)}, dominance ${fmt(d)})`}
      className="flex flex-col items-center justify-center gap-3 select-none"
    >
      <svg
        width={size}
        height={size}
        viewBox="-24 -28 288 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ambient acoustic ripple on real speech energy */}
        {geometry.rippleOpacity > 0.01 && (
          <circle
            cx="120"
            cy="112"
            r={geometry.rippleRadius.toFixed(2)}
            stroke={terracotta}
            strokeOpacity={geometry.rippleOpacity.toFixed(2)}
            strokeWidth={1.1 + amp * 0.9}
          />
        )}

        <circle cx="120" cy="112" r="99" stroke={subtleFine} strokeWidth="0.9" />
        <circle
          cx="120"
          cy="112"
          r={(88 + amp * 7).toFixed(2)}
          stroke={subtle}
          strokeWidth={isPlaying ? 1.1 : 0.9}
          strokeDasharray="2.5 5"
        />

        <line x1="12" y1="112" x2="228" y2="112" stroke={subtleFine} strokeWidth="0.85" />
        <line x1="120" y1="6" x2="120" y2="218" stroke={subtleFine} strokeWidth="0.85" />

        {geometry.ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1.toFixed(1)}
            y1={t.y1.toFixed(1)}
            x2={t.x2.toFixed(1)}
            y2={t.y2.toFixed(1)}
            stroke={t.major || (isPlaying && amp > 0.35 && i % 3 === 0) ? terracotta : subtle}
            strokeWidth={t.major ? 1.55 : 0.95}
          />
        ))}

        <path
          d={geometry.outerPath}
          fill={warmTone}
          stroke={ink}
          strokeOpacity={isPlaying ? 0.9 : 0.65}
          strokeWidth={isPlaying ? 1.55 : 1.25}
          style={transitionStyle}
        />

        <path
          d={geometry.midPath}
          fill={accentFill}
          stroke={terracotta}
          strokeWidth={isPlaying ? 1.8 : 1.4}
          style={transitionStyle}
        />

        <circle
          cx="120"
          cy="112"
          r={geometry.innerRadius.toFixed(2)}
          fill={isStage ? '#191817' : '#FBF9F5'}
          stroke={ink}
          strokeOpacity={isPlaying ? 0.88 : 0.72}
          strokeWidth="1.1"
        />

        {geometry.bars.map((b, i) => (
          <line
            key={i}
            x1={b.x.toFixed(1)}
            y1={(112 - b.h / 2).toFixed(1)}
            x2={b.x.toFixed(1)}
            y2={(112 + b.h / 2).toFixed(1)}
            stroke={i === 7 || b.active ? terracotta : ink}
            strokeOpacity={i === 7 || b.active ? 0.98 : 0.72}
            strokeWidth={isPlaying ? 1.9 : 1.6}
            strokeLinecap="round"
          />
        ))}

        <circle
          cx={geometry.dotX.toFixed(1)}
          cy={geometry.dotY.toFixed(1)}
          r={(3.4 + amp * 2.2).toFixed(2)}
          fill={terracotta}
          stroke={isStage ? '#191817' : '#FBF9F5'}
          strokeWidth="1.25"
        />
      </svg>

      <div
        className="flex items-center gap-3 font-mono-tech text-[10.5px] tracking-[0.1em] uppercase"
        style={{ color: isStage ? 'rgba(234, 227, 216, 0.68)' : 'var(--ink-muted)' }}
      >
        <span>V {fmt(v)}</span>
        <span aria-hidden="true">·</span>
        <span>A {fmt(a)}</span>
        <span aria-hidden="true">·</span>
        <span>D {fmt(d)}</span>
      </div>
    </div>
  );
}
