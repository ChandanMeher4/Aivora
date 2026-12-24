const TINT_BY_EMOTION = {
  angry: 'rgba(239, 68, 68, 0.14)',
  frustrated: 'rgba(249, 115, 22, 0.13)',
  sad: 'rgba(56, 189, 248, 0.13)',
  melancholic: 'rgba(96, 165, 250, 0.12)',
  happy: 'rgba(250, 204, 21, 0.11)',
  excited: 'rgba(251, 146, 60, 0.13)',
  hopeful: 'rgba(52, 211, 153, 0.12)',
  fearful: 'rgba(168, 85, 247, 0.15)',
  anxious: 'rgba(251, 113, 133, 0.12)',
  neutral: 'rgba(139, 92, 246, 0.12)',
};

export default function AmbientBackdrop({ emotion = 'neutral', isRecording = false }) {
  const glowColor = isRecording
    ? 'rgba(239, 68, 68, 0.18)'
    : TINT_BY_EMOTION[emotion] || TINT_BY_EMOTION.neutral;

  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      <div
        className="absolute inset-0 transition-colors duration-1000"
        style={{
          background: `radial-gradient(60% 50% at 50% 18%, ${glowColor} 0%, transparent 70%),
                       radial-gradient(45% 45% at 85% 80%, rgba(99, 102, 241, 0.1) 0%, transparent 70%),
                       radial-gradient(40% 40% at 15% 75%, rgba(168, 85, 247, 0.08) 0%, transparent 70%),
                       #07070c`,
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
    </div>
  );
}
