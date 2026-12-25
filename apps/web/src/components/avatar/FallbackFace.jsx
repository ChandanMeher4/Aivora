/**
 * Clean, minimal expressive face driven mathematically by VAD vectors.
 * Harmonized with the Editorial Cinema palette (warm parchment + espresso ink + terracotta).
 */
export default function FallbackFace({
  vad,
  emotion = 'neutral',
  loading = false,
  variant = 'stage', // 'stage' | 'paper'
  size = 200,
}) {
  const v = Array.isArray(vad) ? Number(vad[0] ?? 0) : Number(vad?.valence ?? 0);
  const a = Array.isArray(vad) ? Number(vad[1] ?? 0) : Number(vad?.arousal ?? 0);
  const d = Array.isArray(vad) ? Number(vad[2] ?? 0) : Number(vad?.dominance ?? 0);

  const mouthSmile = Math.max(0, v * 0.85);
  const mouthFrown = Math.max(0, -v * 0.85);
  const browFurrow = Math.max(0, -v * Math.max(0, a) * 0.75);
  const browRaise = Math.max(0, a * 0.45);
  const eyeWide = Math.max(0, a * 0.55);
  const jawTension = Math.max(0, -d * Math.max(0, a) * 0.5);
  const forcedSmile = a > 0.5 && v < 0 ? a * 0.4 : 0;

  const isStage = variant === 'stage';
  const faceFill = v > 0 ? '#F2E7D6' : '#E6DFD5';
  const strokeRing = isStage ? 'rgba(244, 240, 232, 0.16)' : 'rgba(40, 36, 31, 0.14)';
  const ink = '#28241F';

  return (
    <div
      role="img"
      aria-label={`Expressive face showing ${emotion} emotion`}
      className="flex items-center justify-center select-none"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 160 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Warm minimal face sphere */}
        <circle
          cx="80"
          cy="80"
          r="68"
          fill={faceFill}
          stroke={strokeRing}
          strokeWidth="1.5"
          style={{ transition: 'fill 450ms ease' }}
        />
        <circle
          cx="80"
          cy="80"
          r="66"
          fill="none"
          stroke="rgba(40, 36, 31, 0.06)"
          strokeWidth="4"
        />

        {/* Left Eye */}
        <ellipse
          cx="55"
          cy="66"
          rx="8.5"
          ry={loading ? 2.6 : 7.5 + eyeWide * 4.5}
          fill={ink}
          style={{ transition: 'all 320ms ease' }}
        />
        {!loading && <circle cx="57.6" cy="63.4" r="2.3" fill="rgba(251, 249, 245, 0.85)" />}

        {/* Right Eye */}
        <ellipse
          cx="105"
          cy="66"
          rx="8.5"
          ry={loading ? 2.6 : 7.5 + eyeWide * 4.5}
          fill={ink}
          style={{ transition: 'all 320ms ease' }}
        />
        {!loading && <circle cx="107.6" cy="63.4" r="2.3" fill="rgba(251, 249, 245, 0.85)" />}

        {/* Left Brow */}
        <line
          x1="41"
          y1={50 - browRaise * 9}
          x2="67"
          y2={48 - browRaise * 7 + browFurrow * 11}
          stroke={ink}
          strokeWidth="4.6"
          strokeLinecap="round"
          style={{ transition: 'all 320ms ease' }}
        />

        {/* Right Brow */}
        <line
          x1="93"
          y1={48 - browRaise * 7 + browFurrow * 11}
          x2="119"
          y2={50 - browRaise * 9}
          stroke={ink}
          strokeWidth="4.6"
          strokeLinecap="round"
          style={{ transition: 'all 320ms ease' }}
        />

        {/* Mouth */}
        {mouthSmile > 0.1 || forcedSmile > 0.1 ? (
          <path
            d={`M 52 104 Q 80 ${104 + (mouthSmile + forcedSmile) * 26} 108 104`}
            stroke={ink}
            strokeWidth="4.6"
            strokeLinecap="round"
            fill="none"
            style={{ transition: 'all 360ms ease' }}
          />
        ) : mouthFrown > 0.1 ? (
          <path
            d={`M 52 114 Q 80 ${114 - mouthFrown * 26} 108 114`}
            stroke={ink}
            strokeWidth="4.6"
            strokeLinecap="round"
            fill="none"
            style={{ transition: 'all 360ms ease' }}
          />
        ) : (
          <line
            x1="57"
            y1={109 + (loading ? 4 : 0)}
            x2="103"
            y2={109 + (loading ? 4 : 0)}
            stroke={ink}
            strokeWidth="4.6"
            strokeLinecap="round"
            style={{ transition: 'all 360ms ease' }}
          />
        )}

        {/* Subtle terracotta chin shadow for jaw tension */}
        {jawTension > 0.3 && (
          <ellipse
            cx="80"
            cy="132"
            rx={13 + jawTension * 8}
            ry={3.5 + jawTension * 2}
            fill="rgba(169, 96, 73, 0.22)"
          />
        )}

        {/* Subtle drop for high-arousal negative/vulnerable states */}
        {a > 0.65 && v < 0 && d < 0 && (
          <ellipse cx="124" cy="60" rx="4.2" ry="7" fill="rgba(78, 107, 124, 0.6)" />
        )}
      </svg>
    </div>
  );
}
