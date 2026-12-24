import crypto from 'node:crypto';
import { Router } from 'express';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const sessionRouter = Router();

export function createWsTicket(ttlSec = 120) {
  if (!config.security.sessionSecret) return null;
  const payload = JSON.stringify({
    exp: Math.floor(Date.now() / 1000) + ttlSec,
    jti: crypto.randomUUID(),
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto
    .createHmac('sha256', config.security.sessionSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyWsTicket(token) {
  if (!config.security.requireTicket) return true;
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', config.security.sessionSecret)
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

sessionRouter.post('/session', async (req, res) => {
  if (!config.security.requireTicket) {
    res.json({ required: false, ticket: null });
    return;
  }

  const turnstileToken = req.body?.turnstileToken;
  if (!turnstileToken || typeof turnstileToken !== 'string') {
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
      res.status(403).json({ error: 'Human verification failed. Please retry.' });
      return;
    }

    res.json({ required: true, ticket: createWsTicket(120) });
  } catch (err) {
    logger.error({ err: err.message }, 'Turnstile verification error');
    res.status(502).json({ error: 'Verification service temporarily unavailable.' });
  }
});
