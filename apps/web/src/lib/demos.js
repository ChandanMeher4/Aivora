/**
 * Pre-computed interactive demos so public visitors can explore AIvora's
 * analytics, subtext detection, and 3D avatar with zero API quota cost.
 */
export const DEMO_PERFORMANCES = [
  {
    id: 'subtext-fine',
    label: 'Hidden Subtext',
    tag: 'Contradiction',
    transcript: "I'm totally fine. Really, congratulations on getting the promotion without even telling me.",
    result: {
      overall_emotion: 'frustrated',
      original_vad: [-0.25, 0.2, 0.1],
      original_segments: [
        { text: "I'm totally fine.", emotion: 'neutral', intensity: 0.35 },
        { text: 'Really, congratulations on getting the promotion', emotion: 'happy', intensity: 0.3 },
        { text: 'without even telling me.', emotion: 'frustrated', intensity: 0.72 },
      ],
      enhanced_text:
        "[sighs] I'm... I'm totally fine. [looks away] Really, congratulations— on getting the promotion... without even TELLING me.",
      enhanced_vad: [-0.72, 0.58, -0.25],
      enhanced_segments: [
        { text: "I'm... I'm totally fine.", emotion: 'sad', intensity: 0.78 },
        { text: 'Really, congratulations—', emotion: 'frustrated', intensity: 0.65 },
        { text: 'without even TELLING me.', emotion: 'angry', intensity: 0.9 },
      ],
      stage_directions: ['sighs', 'looks away'],
      subtext_detected: true,
      subtext_reason:
        'Flat vocal energy and prolonged silence before the congratulatory clause contradicted the literal positive phrasing ("totally fine", "congratulations").',
      analysis_report:
        'The surface words attempted polite detachment, yet the final clause revealed hurt and resentment. Adding hesitant stutters, an abrupt em-dash pause, and vocal stress on "TELLING" pulls the buried subtext to the foreground while shifting Valence sharply downward (-0.25 → -0.72).',
      provider: 'demo',
    },
  },
  {
    id: 'breakthrough-joy',
    label: 'Quiet Breakthrough',
    tag: 'Hopeful → Excited',
    transcript: 'After all those nights thinking it would never work, we actually launched it today.',
    result: {
      overall_emotion: 'hopeful',
      original_vad: [0.45, 0.32, 0.35],
      original_segments: [
        { text: 'After all those nights thinking it would never work,', emotion: 'melancholic', intensity: 0.55 },
        { text: 'we actually launched it today.', emotion: 'hopeful', intensity: 0.68 },
      ],
      enhanced_text:
        "[pause] After all those nights thinking it would... never work— [nods] we ACTUALLY launched it today! [excited]",
      enhanced_vad: [0.88, 0.82, 0.78],
      enhanced_segments: [
        { text: 'After all those nights thinking it would... never work—', emotion: 'melancholic', intensity: 0.62 },
        { text: 'we ACTUALLY launched it today!', emotion: 'excited', intensity: 0.95 },
      ],
      stage_directions: ['pause', 'nods', 'excited'],
      subtext_detected: false,
      subtext_reason: '',
      analysis_report:
        'Opened with deliberate restraint and a breath pause so the contrast hits harder. Emphasizing "ACTUALLY" turns quiet relief into earned euphoria, lifting Arousal from 0.32 to 0.82 and Dominance from 0.35 to 0.78.',
      provider: 'demo',
    },
  },
  {
    id: 'quiet-farewell',
    label: 'Last Goodbye',
    tag: 'Sadness Arc',
    transcript: 'I kept telling myself you would come back if I just waited a little longer.',
    result: {
      overall_emotion: 'sad',
      original_vad: [-0.62, -0.35, -0.45],
      original_segments: [
        { text: 'I kept telling myself you would come back', emotion: 'hopeful', intensity: 0.35 },
        { text: 'if I just waited a little longer.', emotion: 'sad', intensity: 0.74 },
      ],
      enhanced_text:
        "[whispers] I kept telling myself... you'd come back— [voice breaking] if I just... waited a LITTLE longer. [looks away]",
      enhanced_vad: [-0.88, -0.52, -0.78],
      enhanced_segments: [
        { text: "I kept telling myself... you'd come back—", emotion: 'melancholic', intensity: 0.82 },
        { text: 'if I just... waited a LITTLE longer.', emotion: 'sad', intensity: 0.96 },
      ],
      stage_directions: ['whispers', 'voice breaking', 'looks away'],
      subtext_detected: false,
      subtext_reason: '',
      analysis_report:
        'Whispered phrasing and broken trailing ellipses mirror fading hope. Lowering Dominance (-0.45 → -0.78) communicates deep vulnerability while gentle emphasis on "LITTLE" crystallizes the ache of waiting.',
      provider: 'demo',
    },
  },
];
