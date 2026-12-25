import { useCallback, useEffect, useRef, useState } from 'react';
import { AUDIO_SAMPLE_RATE, WS_EVENTS, decodePcmFrame } from '@aivora/shared/protocol';
import { CARTESIA_VOICES, DEFAULT_VOICE_ID } from '@aivora/shared/voices';
import { getApiBaseUrl, getWsUrl } from '../config/env.js';
import { mergePcmChunksToInt16, pcmInt16ToNormalizedFloat32, float32ToWav } from '../lib/audio.js';

export function useAivoraSocket({
  onDirectorResult,
  onAudioReady,
  onTranscript,
  onError,
  turnstileToken,
  onVerificationExpired,
}) {
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('Standby');
  const [capabilitiesLoaded, setCapabilitiesLoaded] = useState(false);
  const [capabilities, setCapabilities] = useState({
    cloudTtsConfigured: true,
    sttConfigured: true,
    voiceCloneEnabled: false,
    voiceCloneAvailable: false,
    requiresTicket: false,
    maxAudioBytes: 10 * 1024 * 1024,
    maxAudioSeconds: 60,
    languages: [{ code: 'auto', label: 'Auto-Detect' }, { code: 'en', label: 'English' }],
    voices: CARTESIA_VOICES,
    defaultVoiceId: DEFAULT_VOICE_ID,
  });

  const socketRef = useRef(null);
  const pcmChunksRef = useRef([]);
  const sampleRateRef = useRef(AUDIO_SAMPLE_RATE);
  const firstChunkSeenRef = useRef(false);
  const unmountedRef = useRef(false);
  const reconnectTimerRef = useRef(null);
  const pingIntervalRef = useRef(null);
  const retryAttemptRef = useRef(0);
  const consumedTokenRef = useRef(null);

  // Store latest callbacks in refs so the WS connection never reconnects on re-render
  const callbacksRef = useRef({ onDirectorResult, onAudioReady, onTranscript, onError, onVerificationExpired });
  useEffect(() => {
    callbacksRef.current = { onDirectorResult, onAudioReady, onTranscript, onError, onVerificationExpired };
  }, [onDirectorResult, onAudioReady, onTranscript, onError, onVerificationExpired]);

  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/api/capabilities`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setCapabilities(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCapabilitiesLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!capabilitiesLoaded) return undefined;
    unmountedRef.current = false;

    const clearTimers = () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
    };

    const connect = async () => {
      if (unmountedRef.current) return;
      clearTimers();

      let ticket = null;
      if (capabilities.requiresTicket) {
        if (!turnstileToken || consumedTokenRef.current === turnstileToken) {
          return; // Wait for a fresh Turnstile token before connecting
        }
        consumedTokenRef.current = turnstileToken;
        try {
          const res = await fetch(`${getApiBaseUrl()}/api/session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ turnstileToken }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            callbacksRef.current.onError?.(errData?.error || 'Verification failed. Please complete the check again.');
            callbacksRef.current.onVerificationExpired?.();
            return;
          }
          const data = await res.json();
          ticket = data.ticket;
        } catch {
          callbacksRef.current.onError?.('Could not reach verification server. Please retry.');
          callbacksRef.current.onVerificationExpired?.();
          return;
        }
      }

      if (unmountedRef.current) return;

      const ws = new WebSocket(getWsUrl(ticket));
      ws.binaryType = 'arraybuffer';
      socketRef.current = ws;

      ws.onopen = () => {
        retryAttemptRef.current = 0;
        setIsConnected(true);
        pingIntervalRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: WS_EVENTS.PING }));
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        if (event.data instanceof ArrayBuffer) {
          const pcmBytes = decodePcmFrame(event.data);
          if (!pcmBytes) return;
          pcmChunksRef.current.push(pcmBytes);
          if (!firstChunkSeenRef.current) {
            firstChunkSeenRef.current = true;
            setLoadingStage('Streaming expressive voice…');
          }
          return;
        }

        if (typeof event.data !== 'string') return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        switch (msg.type) {
          case WS_EVENTS.SESSION_READY:
          case WS_EVENTS.PONG:
            break;

          case WS_EVENTS.STATUS:
            setLoadingStage(msg.message || 'Processing…');
            break;

          case WS_EVENTS.TRANSCRIPT:
            callbacksRef.current.onTranscript?.(msg.text || '');
            break;

          case WS_EVENTS.DIRECTOR_RESULT:
            callbacksRef.current.onDirectorResult?.(msg);
            break;

          case WS_EVENTS.TTS_PROGRESS:
            setLoadingStage(msg.message || 'Synthesizing voice…');
            break;

          case WS_EVENTS.AUDIO_META:
            sampleRateRef.current = msg.sampleRate || AUDIO_SAMPLE_RATE;
            pcmChunksRef.current = [];
            firstChunkSeenRef.current = false;
            break;

          case WS_EVENTS.AUDIO_END: {
            const chunks = pcmChunksRef.current;
            pcmChunksRef.current = [];
            firstChunkSeenRef.current = false;
            setLoading(false);
            setLoadingStage('Performance ready');

            if (chunks.length === 0) {
              callbacksRef.current.onError?.('No audio was returned by the voice engine. Please retry.');
              break;
            }

            const int16 = mergePcmChunksToInt16(chunks);
            const float32 = pcmInt16ToNormalizedFloat32(int16);
            const wavBlob = float32ToWav(float32, sampleRateRef.current);
            callbacksRef.current.onAudioReady?.({
              float32,
              sampleRate: sampleRateRef.current,
              wavBlob,
              provider: msg.provider,
              latencyMs: msg.latencyMs,
              timestamps: msg.timestamps || null,
            });
            break;
          }

          case WS_EVENTS.ERROR: {
            pcmChunksRef.current = [];
            firstChunkSeenRef.current = false;
            setLoading(false);
            setLoadingStage('Standby');
            if (msg.code !== 'CANCELLED') {
              callbacksRef.current.onError?.(msg.error || 'Processing failed. Please try again.');
            }
            break;
          }

          default:
            break;
        }
      };

      ws.onclose = () => {
        clearTimers();
        setIsConnected(false);
        setLoading(false);
        if (unmountedRef.current) return;

        // Turnstile tokens are single-use; ask for a fresh check before reconnecting
        if (capabilities.requiresTicket) {
          callbacksRef.current.onVerificationExpired?.();
          return;
        }

        const attempt = retryAttemptRef.current++;
        const delay = Math.min(30_000, 1000 * 2 ** attempt) + Math.floor(Math.random() * 400);
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmountedRef.current = true;
      clearTimers();
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [capabilitiesLoaded, capabilities.requiresTicket, turnstileToken]);

  const sendAudio = useCallback(async (blobOrFile, { useVoiceClone, language, voiceId, consentGranted, prosody }) => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      callbacksRef.current.onError?.('Not connected to the backend yet. Please wait for the green indicator.');
      return false;
    }

    pcmChunksRef.current = [];
    firstChunkSeenRef.current = false;
    setLoading(true);
    setLoadingStage('Uploading audio…');

    try {
      ws.send(
        JSON.stringify({
          type: WS_EVENTS.CONFIG,
          useVoiceClone: Boolean(useVoiceClone),
          language: language || 'auto',
          ...(voiceId ? { voiceId } : {}),
          consentGranted: Boolean(consentGranted),
          ...(prosody ? { prosody } : {}),
        }),
      );
      const buffer = await blobOrFile.arrayBuffer();
      ws.send(buffer);
      return true;
    } catch {
      setLoading(false);
      setLoadingStage('Standby');
      callbacksRef.current.onError?.('Failed to send audio over WebSocket.');
      return false;
    }
  }, []);

  const cancelJob = useCallback(() => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: WS_EVENTS.CANCEL }));
    }
    pcmChunksRef.current = [];
    firstChunkSeenRef.current = false;
    setLoading(false);
    setLoadingStage('Cancelled');
  }, []);

  return {
    isConnected,
    loading,
    loadingStage,
    capabilities,
    sendAudio,
    cancelJob,
  };
}
