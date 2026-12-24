export const AUDIO_SAMPLE_RATE = 44100;
export const AUDIO_CHANNELS = 1;
export const PCM_BINARY_TAG = 0x01; // First byte of binary WS frames carrying raw pcm_s16le

export const LIMITS = {
  MAX_AUDIO_BYTES: 10 * 1024 * 1024, // 10 MiB hard cap
  MIN_AUDIO_BYTES: 512,
  MAX_AUDIO_SECONDS: 60,
  MAX_TRANSCRIPT_CHARS: 2000,
  MAX_ENHANCED_CHARS: 1200,
  MAX_SEGMENTS: 24,
  MAX_STAGE_DIRECTIONS: 16,
  MAX_HISTORY_TURNS: 0, // single-turn performance enhancer
};

export const WS_EVENTS = {
  // Client -> Server (JSON)
  CONFIG: 'config',
  CANCEL: 'cancel',
  PING: 'ping',

  // Server -> Client (JSON)
  SESSION_READY: 'session_ready',
  STATUS: 'status',
  TRANSCRIPT: 'transcript',
  DIRECTOR_RESULT: 'director_result',
  TTS_PROGRESS: 'tts_progress',
  AUDIO_META: 'audio_meta',
  AUDIO_END: 'audio_end',
  PONG: 'pong',
  ERROR: 'error',
};

export const ERROR_CODES = {
  BAD_REQUEST: 'BAD_REQUEST',
  INVALID_AUDIO: 'INVALID_AUDIO',
  AUDIO_TOO_LARGE: 'AUDIO_TOO_LARGE',
  AUDIO_TOO_LONG: 'AUDIO_TOO_LONG',
  EMPTY_TRANSCRIPT: 'EMPTY_TRANSCRIPT',
  BUSY: 'BUSY',
  RATE_LIMITED: 'RATE_LIMITED',
  ORIGIN_DENIED: 'ORIGIN_DENIED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  VOICE_CLONE_DISABLED: 'VOICE_CLONE_DISABLED',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  STT_FAILED: 'STT_FAILED',
  LLM_FAILED: 'LLM_FAILED',
  TTS_FAILED: 'TTS_FAILED',
  CANCELLED: 'CANCELLED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
};

export function encodePcmFrame(pcmBuffer) {
  const bytes = pcmBuffer instanceof Uint8Array ? pcmBuffer : new Uint8Array(pcmBuffer);
  const frame = new Uint8Array(1 + bytes.length);
  frame[0] = PCM_BINARY_TAG;
  frame.set(bytes, 1);
  return frame;
}

export function decodePcmFrame(arrayBuffer) {
  const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
  if (bytes.length < 2 || bytes[0] !== PCM_BINARY_TAG) {
    return null;
  }
  return bytes.subarray(1);
}
