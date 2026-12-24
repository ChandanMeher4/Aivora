import { WebSocketServer } from 'ws';
import { ERROR_CODES, LIMITS, WS_EVENTS } from '@aivora/shared/protocol';
import { config } from '../config/env.js';
import { isOriginAllowed } from '../middleware/originCheck.js';
import { verifyWsTicket } from '../routes/session.js';
import { logger } from '../utils/logger.js';
import { SessionManager } from './sessionHandler.js';

function resolveClientIp(req) {
  if (config.trustProxy > 0) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length > 0) {
        const idx = Math.max(0, parts.length - config.trustProxy);
        return parts[idx];
      }
    }
  }
  return req.socket.remoteAddress || 'unknown';
}

export function attachWebSocketServer(httpServer) {
  const manager = new SessionManager();

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: LIMITS.MAX_AUDIO_BYTES + 1024,
    perMessageDeflate: false, // binary audio is already compressed / streaming
    verifyClient(info, done) {
      const origin = info.req.headers.origin;
      if (!isOriginAllowed(origin)) {
        logger.warn({ origin }, 'Rejected WS upgrade from disallowed origin');
        done(false, 403, 'Origin not allowed');
        return;
      }

      if (config.security.requireTicket) {
        try {
          const url = new URL(info.req.url, 'http://localhost');
          const ticket = url.searchParams.get('ticket');
          if (!verifyWsTicket(ticket)) {
            done(false, 401, 'Valid session ticket required');
            return;
          }
        } catch {
          done(false, 401, 'Invalid upgrade URL');
          return;
        }
      }

      const ip = resolveClientIp(info.req);
      if (manager.countForIp(ip) >= config.limits.maxWsPerIp) {
        logger.warn({ ip }, 'Rejected WS upgrade: IP connection limit reached');
        done(false, 429, 'Too many concurrent connections');
        return;
      }

      done(true);
    },
  });

  wss.on('connection', (ws, req) => {
    const ip = resolveClientIp(req);
    const session = manager.create(ws, ip);
    logger.info({ sessionId: session.id, ip }, 'WS connected');

    manager.safeSendJson(session, {
      type: WS_EVENTS.SESSION_READY,
      sessionId: session.id,
      maxAudioBytes: LIMITS.MAX_AUDIO_BYTES,
      maxAudioSeconds: LIMITS.MAX_AUDIO_SECONDS,
      voiceCloneEnabled: config.xtts.enabled,
    });

    ws.on('pong', () => {
      session.isAlive = true;
    });

    ws.on('message', (data, isBinary) => {
      manager.handleMessage(session.id, data, isBinary).catch((err) => {
        logger.error({ sessionId: session.id, err: err.message }, 'Unhandled WS message error');
        manager.safeSendJson(session, {
          type: WS_EVENTS.ERROR,
          code: ERROR_CODES.INTERNAL_ERROR,
          error: 'Unexpected error processing message.',
        });
      });
    });

    ws.on('close', (code) => {
      manager.destroy(session.id);
      logger.info({ sessionId: session.id, code }, 'WS closed');
    });

    ws.on('error', (err) => {
      logger.warn({ sessionId: session.id, err: err.message }, 'WS socket error');
    });
  });

  const heartbeat = setInterval(() => {
    const now = Date.now();
    for (const session of manager.sessions.values()) {
      if (!session.isAlive) {
        logger.debug({ sessionId: session.id }, 'Terminating unresponsive WS socket');
        session.ws.terminate();
        continue;
      }
      if (now - session.lastActivityAt > config.limits.wsIdleTimeoutMs && !session.activeController) {
        session.ws.close(1000, 'Idle timeout');
        continue;
      }
      session.isAlive = false;
      try {
        session.ws.ping();
      } catch {
        session.ws.terminate();
      }
    }
  }, config.limits.wsPingIntervalMs);
  heartbeat.unref?.();

  wss.on('close', () => clearInterval(heartbeat));

  return { wss, manager };
}
