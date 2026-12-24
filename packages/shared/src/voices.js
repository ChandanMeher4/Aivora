export const CARTESIA_VOICES = [
  {
    id: 'a33f7a4c-100f-41cf-a1fd-5822e8fc253f',
    name: 'Lauren',
    label: 'Lauren — Expressive',
    gender: 'F',
    style: 'Storytelling & dramatic narration',
  },
  {
    id: '26403c37-80c1-4a1a-8692-540551ca2ae5',
    name: 'Marian',
    label: 'Marian — Calm & Poised',
    gender: 'F',
    style: 'Measured pacing & quiet authority',
  },
  {
    id: '6ccbfb76-1fc6-48f7-b71d-91ac6298247b',
    name: 'Tessa',
    label: 'Tessa — Warm',
    gender: 'F',
    style: 'Friendly & conversational',
  },
  {
    id: 'e7cc2b3d-b862-49a1-ac63-cb578c74daa1',
    name: 'Wendy',
    label: 'Wendy — Crisp',
    gender: 'F',
    style: 'Clear & upbeat articulation',
  },
  {
    id: '0834f3df-e650-4766-a20c-5a93a43aa6e3',
    name: 'Leo',
    label: 'Leo — Warm',
    gender: 'M',
    style: 'Genuine & approachable male voice',
  },
  {
    id: '9301949d-b7cd-40d9-a246-5a4430992d6b',
    name: 'Marcus',
    label: 'Marcus — Dramatic',
    gender: 'M',
    style: 'Composed & resonant male voice',
  },
];

export const DEFAULT_VOICE_ID = CARTESIA_VOICES[0].id;

export const ALLOWED_VOICE_IDS = new Set(CARTESIA_VOICES.map((v) => v.id));

export function isValidVoiceId(voiceId) {
  return typeof voiceId === 'string' && ALLOWED_VOICE_IDS.has(voiceId);
}
