/**
 * Refined editorial line-art portrait illustration driven mathematically by VAD vectors.
 * Renders cleanly on either the warm paper workspace or the dark charcoal stage.
 */
export default function FallbackFace({
  vad,
  emotion = 'neutral',
  loading = false,
  variant = 'stage', // 'stage' | 'paper'
  size = 240,
}) {
  const v = Array.isArray(vad) ? Number(vad[0] ?? 0) : Number(vad?.valence ?? 0);
  const a = Array.isArray(vad) ? Number(vad[1] ?? 0) : Number(vad?.arousal ?? 0);
  const d = Array.isArray(vad) ? Number(vad[2] ?? 0) : Number(vad?.dominance ?? 0);

  const smile = Math.max(0, v * 0.85);
  const frown = Math.max(0, -v * 0.85);
  const browFurrow = Math.max(0, -v * Math.max(0, a) * 0.8);
  const browRaise = Math.max(0, a * 0.45);
  const eyeOpen = loading ? 1.8 : 3.2 + Math.max(0, a * 2.2) - Math.max(0, -a * 0.9);
  const headTilt = loading ? 0 : Math.max(-3.5, Math.min(3.5, -d * 2.2 + (v < -0.3 ? -1.4 : 0)));
  const mouthCurve = (smile - frown) * 10;
  const mouthWidth = 13 + Math.abs(v) * 4;
  const lipPart = a > 0.45 ? (a - 0.45) * 4.5 : 0;

  const isStage = variant === 'stage';
  const stroke = isStage ? '#E9E2D7' : '#28241F';
  const strokeMuted = isStage ? 'rgba(233, 226, 215, 0.28)' : 'rgba(40, 36, 31, 0.22)';
  const accent = '#A96049';
  const fillSoft = isStage ? '#262320' : '#EFEAE1';

  return (
    <div
      role="img"
      aria-label={`Portrait illustration interpreting ${emotion} expression`}
      className="flex flex-col items-center justify-center select-none"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 220 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle aperture frame rule */}
        <circle cx="110" cy="108" r="88" stroke={strokeMuted} strokeWidth="0.9" />
        <line x1="18" y1="108" x2="28" y2="108" stroke={strokeMuted} strokeWidth="0.9" />
        <line x1="192" y1="108" x2="202" y2="108" stroke={strokeMuted} strokeWidth="0.9" />

        {/* Shoulders & neckline silhouette */}
        <path
          d="M52 196C58 172 78 161 95 157L110 163L125 157C142 161 162 172 168 196"
          fill={fillSoft}
          stroke={stroke}
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M95 142V158M125 142V158"
          stroke={stroke}
          strokeWidth="1.25"
          strokeLinecap="round"
        />

        {/* Head group with restrained VAD tilt */}
        <g
          transform={`rotate(${headTilt.toFixed(2)} 110 104)`}
          style={{ transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        >
          {/* Sculpted hair contour */}
          <path
            d="M66 98C64 62 84 42 110 42C136 42 156 62 154 98C154 114 149 124 145 129C144 109 144 96 142 86C134 77 120 71 108 66C97 74 84 82 78 90C76 101 76 113 75 129C71 124 66 114 66 98Z"
            fill={fillSoft}
            stroke={stroke}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Face oval */}
          <path
            d="M78 90C78 122 92 146 110 146C128 146 142 122 142 90C142 74 127 64 110 64C93 64 78 74 78 90Z"
            fill={isStage ? '#191817' : '#FBF9F5'}
            stroke={stroke}
            strokeWidth="1.35"
          />

          {/* Subtle warm cheek tone cue */}
          <ellipse cx="89" cy="108" rx="6.5" ry="3.2" fill={accent} fillOpacity={isStage ? 0.22 : 0.14} />
          <ellipse cx="131" cy="108" rx="6.5" ry="3.2" fill={accent} fillOpacity={isStage ? 0.22 : 0.14} />

          {/* Left eyebrow */}
          <path
            d={`M86 ${(87 - browRaise * 5 + browFurrow * 2).toFixed(1)} Q95 ${(84 - browRaise * 6).toFixed(1)} 103 ${(87 - browRaise * 3 + browFurrow * 5.5).toFixed(1)}`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{ transition: 'd 380ms ease' }}
          />

          {/* Right eyebrow */}
          <path
            d={`M117 ${(87 - browRaise * 3 + browFurrow * 5.5).toFixed(1)} Q125 ${(84 - browRaise * 6).toFixed(1)} 134 ${(87 - browRaise * 5 + browFurrow * 2).toFixed(1)}`}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{ transition: 'd 380ms ease' }}
          />

          {/* Eyes */}
          <ellipse cx="95" cy="96" rx="4.6" ry={eyeOpen.toFixed(2)} fill={stroke} />
          <ellipse cx="125" cy="96" rx="4.6" ry={eyeOpen.toFixed(2)} fill={stroke} />
          {!loading && (
            <>
              <circle cx="96.3" cy="94.7" r="1.1" fill={isStage ? '#191817' : '#FBF9F5'} />
              <circle cx="126.3" cy="94.7" r="1.1" fill={isStage ? '#191817' : '#FBF9F5'} />
            </>
          )}

          {/* Minimalist nose bridge line */}
          <path
            d="M110 96C109 104 108 110 106.5 113.5C108.5 115 111.5 115 113 114"
            stroke={strokeMuted}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Restrained expressive mouth */}
          <path
            d={`M${(110 - mouthWidth).toFixed(1)} 126 Q110 ${(126 + mouthCurve).toFixed(1)} ${(110 + mouthWidth).toFixed(1)} 126`}
            stroke={accent}
            strokeWidth="1.7"
            strokeLinecap="round"
            fill="none"
          />
          {lipPart > 0.35 && (
            <path
              d={`M${(110 - mouthWidth * 0.65).toFixed(1)} ${(127.5 + lipPart * 0.3).toFixed(1)} Q110 ${(128 + mouthCurve + lipPart).toFixed(1)} ${(110 + mouthWidth * 0.65).toFixed(1)} ${(127.5 + lipPart * 0.3).toFixed(1)}`}
              stroke={strokeMuted}
              strokeWidth="1.1"
              strokeLinecap="round"
              fill="none"
            />
          )}
        </g>

        {/* Quiet register marks */}
        <circle cx="110" cy="20" r="1.6" fill={accent} />
      </svg>
    </div>
  );
}
