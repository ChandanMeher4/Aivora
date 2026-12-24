import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const sessionRouter = Router();

const sessionRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many verification attempts. Please wait a minute and try again.' },
});

function getAllowedHostnames() {
  const hosts = new Set();
  for (const origin of config.allowedOrigins) {
    try {
      hosts.add(new URL(origin).hostname.toLowerCase());
    } catch {
      // Ignore malformed origin entry
    }
  }
  return hosts;
}

export function createWsTicket(ttlSec = 120, secret = config.security.sessionSecret) {
  if (!secret) return null;
  const payload = JSON.stringify({
    exp: Math.floor(Date.now() / 1000) + ttlSec,
    jti: crypto.randomUUID(),
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyWsTicket(token, { secret = config.security.sessionSecret, requireTicket = config.security.requireTicket } = {}) {
  if (!requireTicket) return true;
  if (!token || typeof token !== 'string' || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return Number.isFinite(parsed.exp) && parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

sessionRouter.post('/session', sessionRateLimiter, async (req, res) => {
  if (!config.security.requireTicket) {
    res.json({ required: false, ticket: null });
    return;
  }

  const turnstileToken = req.body?.turnstileToken;
  if (!turnstileToken || typeof turnstileToken !== 'string' || turnstileToken.length > 4096) {
    res.status(400).json({ error: 'Verification token is required.' });
    return;
  }

  try {
    const body = new URLSearchParams({
      secret: config.security.turnstileSecret,
      response: turnstileToken,
      ...(req.ip ? { remoteip: req.ip } : {}),
    });

    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(8_000),
    });
    const outcome = await verifyRes.json();

    if (!outcome?.success) {
      logger.warn({ errorCodes: outcome?.['error-codes'] }, 'Turnstile verification failed');
      res.status(403).json({ error: 'Human verification failed. Please retry.' });
      return;
    }

    if (config.isProd && outcome.hostname) {
      const allowedHosts = getAllowedHostnames();
      if (allowedHosts.size > 0 && !allowedHosts.has(String(outcome.hostname).toLowerCase())) {
        logger.warn({ hostname: outcome.hostname }, 'Turnstile hostname mismatch');
        res.status(403).json({ error: 'Verification hostname mismatch.' });
        return;
      }
    }

    res.json({ required: true, ticket: createWsTicket(120) });
  } catch (err) {
    logger.error({ err: err.message }, 'Turnstile verification error');
    res.status(502).json({ error: 'Verification service temporarily unavailable.' });
  }
});
