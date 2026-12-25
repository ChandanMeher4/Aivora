import { useMemo } from 'react';

function clamp(n, min, max) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

/**
 * Generate a closed smooth polar harmonic path driven by VAD vectors.
 * Calm/low arousal produces serene circular geometry; higher arousal adds
 * crisp acoustic tension; valence tilts vertical poise; dominance scales aperture.
 */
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
    const overtone = Math.cos(theta * (lobes + 2) - phase * 0.7) * (amplitude * 0.34);
    const tilt = Math.sin(theta) * verticalBias;
    const r = baseRadius + harmonic + overtone;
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
 * "Acoustic Aperture" — an editorial cinema instrument inspired by studio condenser
 * diaphragms and precision optical irises, visualizing Valence, Arousal & Dominance.
 */
export default function FallbackFace({
  vad,
  emotion = 'neutral',
  loading = false,
  variant = 'stage', // 'stage' | 'paper'
  size = 220,
}) {
  const v = clamp(Array.isArray(vad) ? vad[0] : vad?.valence, -1, 1);
  const a = clamp(Array.isArray(vad) ? vad[1] : vad?.arousal, -1, 1);
  const d = clamp(Array.isArray(vad) ? vad[2] : vad?.dominance, -1, 1);

  const isStage = variant === 'stage';
  const ink = isStage ? '#EAE3D8' : '#28241F';
  const subtle = isStage ? 'rgba(234, 227, 216, 0.16)' : 'rgba(40, 36, 31, 0.16)';
  const subtleFine = isStage ? 'rgba(234, 227, 216, 0.08)' : 'rgba(40, 36, 31, 0.08)';
  const terracotta = '#A96049';
  const warmTone = v >= 0 ? 'rgba(234, 227, 216, 0.12)' : 'rgba(109, 103, 95, 0.16)';
  const accentFill = loading ? 'rgba(169, 96, 73, 0.22)' : 'rgba(169, 96, 73, 0.18)';

  const geometry = useMemo(() => {
    const intensity = (a + 1) / 2; // 0 calm -> 1 intense
    const poise = (d + 1) / 2; // 0 intimate -> 1 commanding
    const lobes = Math.round(3 + intensity * 5); // 3 to 8 harmonics
    const ampOuter = loading ? 1.5 : 1.5 + intensity * 10.5;
    const ampMid = loading ? 1.0 : 1.0 + intensity * 7.5;
    const outerRadius = 56 + poise * 22; // 56 to 78
    const midRadius = 38 + poise * 15; // 38 to 53
    const innerRadius = 15 + poise * 10; // 15 to 25
    const verticalBias = -v * 6; // slight upward/downward poise

    const outerPath = buildHarmonicRingPath({
      cx: 120,
      cy: 112,
      baseRadius: outerRadius,
      lobes,
      amplitude: ampOuter,
      phase: v * 1.4,
      verticalBias,
    });
    const midPath = buildHarmonicRingPath({
      cx: 120,
      cy: 112,
      baseRadius: midRadius,
      lobes: Math.max(3, lobes - 1),
      amplitude: ampMid,
      phase: -v * 1.8 + 0.9,
      verticalBias: verticalBias * 0.6,
    });

    // Optical aperture tick marks (24 ticks around outer reticle)
    const ticks = Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const major = i % 6 === 0;
      const r1 = major ? 90 : 93;
      const r2 = 98;
      return {
        x1: 120 + Math.cos(angle) * r1,
        y1: 112 + Math.sin(angle) * r1,
        x2: 120 + Math.cos(angle) * r2,
        y2: 112 + Math.sin(angle) * r2,
        major,
      };
    });

    // Radial voice bars inside core proportional to dominance & arousal
    const bars = Array.from({ length: 11 }, (_, i) => {
      const norm = (i - 5) / 5; // -1..1
      const env = Math.max(0.18, 1 - Math.abs(norm) * 0.72);
      const height = Math.max(
        4,
        (6 + intensity * 18 + poise * 5) * env + Math.sin(i * 1.7 + v * 3) * (2 + intensity * 4),
      );
      return { x: 120 + norm * 22, h: Math.min(34, height) };
    });

    // VAD compass needle angle maps valence (horizontal) & arousal (vertical)
    const dotX = 120 + v * 28;
    const dotY = 112 - a * 28;

    return { outerPath, midPath, innerRadius, ticks, bars, dotX, dotY };
  }, [v, a, d, loading]);

  const fmt = (n) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2));

  return (
    <div
      role="img"
      aria-label={`Acoustic aperture visualizing ${emotion} emotion (valence ${fmt(v)}, arousal ${fmt(a)}, dominance ${fmt(d)})`}
      className="flex flex-col items-center justify-center gap-3 select-none"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 240 224"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer precision reticle */}
        <circle cx="120" cy="112" r="98" stroke={subtleFine} strokeWidth="0.9" />
        <circle cx="120" cy="112" r="88" stroke={subtle} strokeWidth="0.9" strokeDasharray="2 5" />

        {/* Crosshair axes (V = horizontal, A = vertical) */}
        <line x1="16" y1="112" x2="224" y2="112" stroke={subtleFine} strokeWidth="0.85" />
        <line x1="120" y1="8" x2="120" y2="216" stroke={subtleFine} strokeWidth="0.85" />

        {/* Optical degree ticks */}
        {geometry.ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1.toFixed(1)}
            y1={t.y1.toFixed(1)}
            x2={t.x2.toFixed(1)}
            y2={t.y2.toFixed(1)}
            stroke={t.major ? terracotta : subtle}
            strokeWidth={t.major ? 1.4 : 0.85}
          />
        ))}

        {/* Harmonic outer contour (arousal & dominance) */}
        <path
          d={geometry.outerPath}
          fill={warmTone}
          stroke={ink}
          strokeOpacity="0.62"
          strokeWidth="1.2"
          style={{ transition: 'd 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Harmonic inner contour (terracotta tension shell) */}
        <path
          d={geometry.midPath}
          fill={accentFill}
          stroke={terracotta}
          strokeWidth="1.35"
          style={{ transition: 'd 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Core aperture ring */}
        <circle
          cx="120"
          cy="112"
          r={geometry.innerRadius}
          fill={isStage ? '#191817' : '#FBF9F5'}
          stroke={ink}
          strokeOpacity="0.72"
          strokeWidth="1"
          style={{ transition: 'r 400ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Precision waveform bars inside core */}
        {geometry.bars.map((b, i) => (
          <line
            key={i}
            x1={b.x.toFixed(1)}
            y1={(112 - b.h / 2).toFixed(1)}
            x2={b.x.toFixed(1)}
            y2={(112 + b.h / 2).toFixed(1)}
            stroke={i === 5 ? terracotta : ink}
            strokeOpacity={i === 5 ? 0.95 : 0.55}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ))}

        {/* Subtle Valence / Arousal coordinate marker */}
        <circle
          cx={geometry.dotX.toFixed(1)}
          cy={geometry.dotY.toFixed(1)}
          r="3.2"
          fill={terracotta}
          stroke={isStage ? '#191817' : '#FBF9F5'}
          strokeWidth="1.2"
          style={{ transition: 'cx 420ms ease, cy 420ms ease' }}
        />
      </svg>

      {/* Quiet monospaced VAD coordinate readout */}
      <div
        className="flex items-center gap-3 font-mono-tech text-[10px] tracking-[0.1em] uppercase"
        style={{ color: isStage ? 'rgba(234, 227, 216, 0.62)' : 'var(--ink-muted)' }}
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
