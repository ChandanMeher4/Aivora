import crypto from 'node:crypto';
import { ERROR_CODES, WS_EVENTS, encodePcmFrame } from '@aivora/shared/protocol';
import { ClientMessageSchema } from '@aivora/shared/schemas';
import { config } from '../config/env.js';
import { jobLimiter, jobSemaphore } from '../middleware/rateLimiter.js';
import { runPipeline } from '../pipeline/runPipeline.js';
import { isAbortError, toClientError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const MAX_BUFFERED_AMOUNT = 4 * 1024 * 1024;

export class SessionManager {
  constructor() {
    this.sessions = new Map();
    this.ipCounts = new Map();
  }

  countForIp(ip) {
    return this.ipCounts.get(ip) || 0;
  }

  create(ws, ip) {
    const sessionId = crypto.randomUUID();
    const session = {
      id: sessionId,
      ws,
      ip,
      isAlive: true,
      lastActivityAt: Date.now(),
      activeController: null,
      config: {
        useVoiceClone: false,
        language: 'auto',
        voiceId: config.cartesia.voiceId,
        consentGranted: false,
        prosody: undefined,
      },
    };
    this.sessions.set(sessionId, session);
    this.ipCounts.set(ip, this.countForIp(ip) + 1);
    return session;
  }

  destroy(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.activeController?.abort();
    this.sessions.delete(sessionId);

    const remaining = Math.max(0, this.countForIp(session.ip) - 1);
    if (remaining === 0) this.ipCounts.delete(session.ip);
    else this.ipCounts.set(session.ip, remaining);
  }

  safeSendJson(session, payload) {
    if (!this.sessions.has(session.id) || session.ws.readyState !== 1) return false;
    if (session.ws.bufferedAmount > MAX_BUFFERED_AMOUNT) {
      logger.warn({ sessionId: session.id }, 'Dropping slow WS client due to backpressure');
      session.ws.close(1008, 'Client too slow');
      return false;
    }
    try {
      session.ws.send(JSON.stringify(payload));
      return true;
    } catch (err) {
      logger.warn({ sessionId: session.id, err: err.message }, 'WS send JSON failed');
      return false;
    }
  }

  safeSendBinary(session, pcmBuffer) {
    if (!this.sessions.has(session.id) || session.ws.readyState !== 1) return false;
    if (session.ws.bufferedAmount > MAX_BUFFERED_AMOUNT) {
      logger.warn({ sessionId: session.id }, 'Closing slow WS client during binary stream');
      session.ws.close(1008, 'Client too slow');
      return false;
    }
    try {
      session.ws.send(encodePcmFrame(pcmBuffer), { binary: true });
      return true;
    } catch (err) {
      logger.warn({ sessionId: session.id, err: err.message }, 'WS send binary failed');
      return false;
    }
  }

  async handleMessage(sessionId, rawMessage, isBinary) {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.lastActivityAt = Date.now();

    if (!isBinary) {
      let json;
      try {
        json = JSON.parse(rawMessage.toString('utf8'));
      } catch {
        this.safeSendJson(session, {
          type: WS_EVENTS.ERROR,
          code: ERROR_CODES.BAD_REQUEST,
          error: 'Malformed JSON control message.',
        });
        return;
      }

      const parsed = ClientMessageSchema.safeParse(json);
      if (!parsed.success) {
        this.safeSendJson(session, {
          type: WS_EVENTS.ERROR,
          code: ERROR_CODES.BAD_REQUEST,
          error: 'Invalid control message format.',
        });
        return;
      }

      const msg = parsed.data;
      if (msg.type === WS_EVENTS.PING) {
        this.safeSendJson(session, { type: WS_EVENTS.PONG, ts: Date.now() });
        return;
      }
      if (msg.type === WS_EVENTS.CANCEL) {
        if (session.activeController) {
          session.activeController.abort();
          session.activeController = null;
          this.safeSendJson(session, {
            type: WS_EVENTS.ERROR,
            code: ERROR_CODES.CANCELLED,
            error: 'Cancelled.',
          });
        }
        return;
      }
      if (msg.type === WS_EVENTS.CONFIG) {
        session.config = {
          useVoiceClone: msg.useVoiceClone && config.xtts.enabled,
          language: msg.language,
          voiceId: msg.voiceId || config.cartesia.voiceId,
          consentGranted: msg.consentGranted,
          prosody: msg.prosody,
        };
        return;
      }
      return;
    }

    // Binary message -> Audio processing job
    if (session.activeController) {
      this.safeSendJson(session, {
        type: WS_EVENTS.ERROR,
        code: ERROR_CODES.BUSY,
        error: 'Another recording is still processing. Please wait or cancel it first.',
      });
      return;
    }

    const quota = jobLimiter.consume(session.ip);
    if (!quota.allowed) {
      this.safeSendJson(session, {
        type: WS_EVENTS.ERROR,
        code: ERROR_CODES.RATE_LIMITED,
        error: `Rate limit reached (${quota.scope}). Please wait ${quota.retryAfterSec}s before trying again.`,
      });
      return;
    }

    if (!jobSemaphore.tryAcquire()) {
      this.safeSendJson(session, {
        type: WS_EVENTS.ERROR,
        code: ERROR_CODES.BUSY,
        error: 'Server is currently at peak capacity. Please try again in a few seconds.',
      });
      return;
    }

    const controller = new AbortController();
    session.activeController = controller;
    const audioBuffer = Buffer.isBuffer(rawMessage) ? rawMessage : Buffer.from(rawMessage);

    try {
      await runPipeline(audioBuffer, session.config, {
        signal: controller.signal,
        onEvent: (event) => {
          this.safeSendJson(session, event);
        },
        onPcmChunk: (chunk) => {
          const ok = this.safeSendBinary(session, chunk);
          if (!ok) controller.abort();
        },
      });
    } catch (err) {
      if (isAbortError(err)) {
        logger.debug({ sessionId }, 'Pipeline aborted');
      } else {
        const clientErr = toClientError(err);
        logger.warn({ sessionId, code: clientErr.code, err: err.message }, 'Pipeline failed');
        this.safeSendJson(session, { type: WS_EVENTS.ERROR, ...clientErr });
      }
    } finally {
      if (session.activeController === controller) {
        session.activeController = null;
      }
      jobSemaphore.release();
    }
  }
}
