/**
 * Pre-rendered interactive demos synthesized once via Cartesia sonic-latest
 * so public visitors experience real expressive voice, waveforms, and lip-sync
 * with zero runtime API calls.
 */
export const DEMO_PERFORMANCES = [
  {
    id: 'subtext-fine',
    label: 'Hidden Subtext',
    tag: 'Contradiction',
    transcript: "I'm totally fine. Really, congratulations on getting the promotion without even telling me.",
    audio: {
      url: '/demos/subtext-fine.mp3',
      voiceName: 'Lauren',
      durationSec: 8.96,
      peaks: [
        0.643, 0.72, 0.384, 0.137, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08,
        0.08, 0.08, 0.58, 0.594, 0.196, 0.626, 0.752, 0.441, 0.805, 0.327,
        0.13, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.119,
        1, 0.981, 0.607, 0.154, 0.16, 0.409, 0.909, 0.933, 0.987, 0.965,
        0.499, 0.486, 0.341, 0.436, 0.328, 0.08, 0.221, 0.29, 0.49, 0.409,
        0.398, 0.254, 0.437, 0.544, 0.353, 0.235, 0.118, 0.08, 0.08, 0.08,
        0.08, 0.08, 0.08, 0.08, 0.08, 0.419, 0.596, 0.596, 0.574, 0.5,
        0.287, 0.545, 0.409, 0.152, 0.083, 0.08,
      ],
      timestamps: {
        words: [
          "I'm...", "I'm", 'totally', 'fine.', 'Really,', 'congratulations—',
          'on', 'getting', 'the', 'promotion...', 'without', 'even', 'TELLING', 'me.',
        ],
        start: [0.04, 1.431, 1.64, 2.04, 3.483, 4.112, 5.478, 5.64, 5.88, 5.996, 7.56, 8.021, 8.2, 8.6],
        end: [0.52, 1.64, 2.04, 2.6, 4.04, 5.4, 5.64, 5.88, 5.96, 6.84, 7.96, 8.2, 8.6, 9],
      },
    },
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
        'The surface words attempted polite detachment, yet the final clause revealed hurt and resentment. Adding hesitant stutters, an abrupt em-dash pause, and vocal stress on "TELLING" pulls the buried subtext to the foreground while shifting Valence sharply downward (−0.25 → −0.72).',
      provider: 'demo',
    },
  },
  {
    id: 'breakthrough-joy',
    label: 'Quiet Breakthrough',
    tag: 'Hopeful → Excited',
    transcript: 'After all those nights thinking it would never work, we actually launched it today.',
    audio: {
      url: '/demos/breakthrough-joy.mp3',
      voiceName: 'Leo',
      durationSec: 5.36,
      peaks: [
        0.473, 0.487, 0.08, 0.37, 0.482, 0.08, 0.08, 0.503, 0.612, 0.477,
        0.445, 0.324, 0.149, 0.172, 0.788, 0.505, 0.081, 0.08, 0.332, 0.216,
        0.38, 0.332, 0.331, 0.179, 0.296, 0.095, 0.08, 0.08, 0.08, 0.258,
        0.885, 0.873, 0.416, 0.278, 0.147, 0.232, 0.507, 0.392, 0.195, 0.126,
        0.142, 0.101, 0.08, 0.08, 0.179, 0.291, 0.109, 0.08, 0.08, 0.381,
        1, 0.921, 0.299, 0.141, 0.135, 0.361, 0.264, 0.388, 0.409, 0.216,
        0.428, 0.514, 0.883, 0.646, 0.177, 0.107, 0.709, 0.163, 0.08, 0.397,
        0.453, 0.563, 0.437, 0.155, 0.099, 0.08,
      ],
      timestamps: {
        words: [
          'After', 'all', 'those', 'nights', 'thinking', 'it', 'would...',
          'never', 'work—', 'we', 'ACTUALLY', 'launched', 'it', 'today!',
        ],
        start: [0.04, 0.381, 0.68, 0.999, 1.267, 1.56, 1.64, 2.118, 2.361, 3.083, 3.455, 4.2, 4.68, 4.839],
        end: [0.36, 0.68, 0.92, 1.24, 1.56, 1.64, 1.96, 2.36, 3.08, 3.32, 4.12, 4.68, 4.76, 5.4],
      },
    },
    result: {
      overall_emotion: 'hopeful',
      original_vad: [0.45, 0.32, 0.35],
      original_segments: [
        { text: 'After all those nights thinking it would never work,', emotion: 'melancholic', intensity: 0.55 },
        { text: 'we actually launched it today.', emotion: 'hopeful', intensity: 0.68 },
      ],
      enhanced_text:
        '[pause] After all those nights thinking it would... never work— [nods] we ACTUALLY launched it today! [excited]',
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
    audio: {
      url: '/demos/quiet-farewell.mp3',
      voiceName: 'Marian',
      durationSec: 6.08,
      peaks: [
        0.327, 0.297, 0.216, 1, 0.466, 0.25, 0.458, 0.624, 0.689, 0.48,
        0.491, 0.298, 0.231, 0.386, 0.327, 0.169, 0.081, 0.08, 0.08, 0.08,
        0.08, 0.08, 0.08, 0.198, 0.244, 0.286, 0.283, 0.218, 0.273, 0.226,
        0.191, 0.177, 0.144, 0.08, 0.08, 0.113, 0.102, 0.245, 0.253, 0.195,
        0.224, 0.139, 0.135, 0.085, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08,
        0.08, 0.08, 0.08, 0.08, 0.08, 0.098, 0.638, 0.682, 0.493, 0.556,
        0.324, 0.148, 0.366, 0.175, 0.415, 0.526, 0.421, 0.151, 0.266, 0.315,
        0.247, 0.147, 0.155, 0.088, 0.08, 0.08,
      ],
      timestamps: {
        words: [
          'I', 'kept', 'telling', 'myself...', "you'd", 'come', 'back—',
          'if', 'I', 'just...', 'waited', 'a', 'LITTLE', 'longer.',
        ],
        start: [0.04, 0.12, 0.44, 0.76, 1.738, 2.04, 2.242, 2.882, 3, 3.082, 4.44, 4.965, 5.08, 5.401],
        end: [0.12, 0.44, 0.76, 1.56, 2.04, 2.2, 2.84, 3, 3.08, 3.64, 4.92, 5.08, 5.4, 6.12],
      },
    },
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
        'Whispered phrasing and broken trailing ellipses mirror fading hope. Lowering Dominance (−0.45 → −0.78) communicates deep vulnerability while gentle emphasis on "LITTLE" crystallizes the ache of waiting.',
      provider: 'demo',
    },
  },
];
