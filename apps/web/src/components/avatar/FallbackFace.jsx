import { motion } from 'framer-motion';

export default function FallbackFace({ vad, emotion = 'neutral', loading = false, size = 160 }) {
  const v = Array.isArray(vad) ? vad[0] ?? 0 : vad?.valence ?? 0;
  const a = Array.isArray(vad) ? vad[1] ?? 0 : vad?.arousal ?? 0;
  const d = Array.isArray(vad) ? vad[2] ?? 0 : vad?.dominance ?? 0;

  const mouthSmile = Math.max(0, v * 0.85);
  const mouthFrown = Math.max(0, -v * 0.85);
  const browFurrow = Math.max(0, -v * Math.max(0, a) * 0.75);
  const browRaise = Math.max(0, a * 0.45);
  const eyeWide = Math.max(0, a * 0.65);
  const jawTension = Math.max(0, -d * Math.max(0, a) * 0.5);
  const forcedSmile = a > 0.5 && v < 0 ? a * 0.45 : 0;

  const faceHue = v > 0 ? '245, 232, 220' : '218, 212, 224';

  return (
    <motion.div
      role="img"
      aria-label={`Expressive face showing ${emotion} emotion`}
      initial={{ scale: 0.92, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, y: [0, -4, 0] }}
      transition={{
        y: { repeat: Infinity, duration: 4, ease: 'easeInOut' },
        scale: { type: 'spring', stiffness: 280, damping: 22 },
      }}
      className="flex items-center justify-center w-full h-full"
    >
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 160 160"
        animate={loading ? { rotate: [0, -2, 2, 0] } : { rotate: 0 }}
        transition={{ repeat: loading ? Infinity : 0, duration: 2.6, ease: 'easeInOut' }}
      >
        <circle
          cx="80"
          cy="80"
          r="70"
          fill={`rgb(${faceHue})`}
          stroke="rgba(168,85,247,0.35)"
          strokeWidth="2"
          style={{ transition: 'fill 0.5s ease' }}
        />
        <circle cx="80" cy="80" r="69" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="6" />

        <ellipse
          cx="55"
          cy="65"
          rx="10"
          ry={loading ? 3 : 8 + eyeWide * 5}
          fill="#18181b"
          style={{ transition: 'all 0.35s ease' }}
        />
        {!loading && <circle cx="58" cy="62" r="2.8" fill="rgba(255,255,255,0.85)" />}

        <ellipse
          cx="105"
          cy="65"
          rx="10"
          ry={loading ? 3 : 8 + eyeWide * 5}
          fill="#18181b"
          style={{ transition: 'all 0.35s ease' }}
        />
        {!loading && <circle cx="108" cy="62" r="2.8" fill="rgba(255,255,255,0.85)" />}

        <line
          x1="40"
          y1={50 - browRaise * 10}
          x2="68"
          y2={48 - browRaise * 8 + browFurrow * 12}
          stroke="#18181b"
          strokeWidth="5"
          strokeLinecap="round"
          style={{ transition: 'all 0.35s ease' }}
        />
        <line
          x1="92"
          y1={48 - browRaise * 8 + browFurrow * 12}
          x2="120"
          y2={50 - browRaise * 10}
          stroke="#18181b"
          strokeWidth="5"
          strokeLinecap="round"
          style={{ transition: 'all 0.35s ease' }}
        />

        {mouthSmile > 0.1 || forcedSmile > 0.1 ? (
          <path
            d={`M 50 105 Q 80 ${105 + (mouthSmile + forcedSmile) * 28} 110 105`}
            fill="none"
            stroke="#18181b"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ transition: 'all 0.45s ease' }}
          />
        ) : mouthFrown > 0.1 ? (
          <path
            d={`M 50 115 Q 80 ${115 - mouthFrown * 28} 110 115`}
            fill="none"
            stroke="#18181b"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ transition: 'all 0.45s ease' }}
          />
        ) : (
          <line
            x1="55"
            y1={110 + (loading ? 4 : 0)}
            x2="105"
            y2={110 + (loading ? 4 : 0)}
            stroke="#18181b"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ transition: 'all 0.45s ease' }}
          />
        )}

        {jawTension > 0.3 && (
          <ellipse
            cx="80"
            cy="136"
            rx={14 + jawTension * 10}
            ry={4 + jawTension * 2}
            fill="rgba(168,85,247,0.22)"
          />
        )}
        {a > 0.65 && v < 0 && d < 0 && (
          <ellipse cx="126" cy="58" rx="4.5" ry="7.5" fill="rgba(96,165,250,0.75)" />
        )}
      </motion.svg>
    </motion.div>
  );
}
