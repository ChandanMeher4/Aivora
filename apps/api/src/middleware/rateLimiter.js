import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';

export function createHttpRateLimiter() {
  return rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again shortly.' },
  });
}

export class SlidingWindowLimiter {
  constructor({ perMin, perHour }) {
    this.perMin = perMin;
    this.perHour = perHour;
    this.buckets = new Map();
  }

  consume(key, now = Date.now()) {
    const oneHourAgo = now - 3_600_000;
    const oneMinAgo = now - 60_000;

    let timestamps = this.buckets.get(key) || [];
    timestamps = timestamps.filter((t) => t > oneHourAgo);

    const lastMinCount = timestamps.filter((t) => t > oneMinAgo).length;
    if (lastMinCount >= this.perMin) {
      this.buckets.set(key, timestamps);
      return { allowed: false, retryAfterSec: 60, scope: 'minute' };
    }
    if (timestamps.length >= this.perHour) {
      this.buckets.set(key, timestamps);
      return { allowed: false, retryAfterSec: 300, scope: 'hour' };
    }

    timestamps.push(now);
    this.buckets.set(key, timestamps);
    return { allowed: true, retryAfterSec: 0 };
  }

  prune(now = Date.now()) {
    const oneHourAgo = now - 3_600_000;
    for (const [key, timestamps] of this.buckets.entries()) {
      const fresh = timestamps.filter((t) => t > oneHourAgo);
      if (fresh.length === 0) this.buckets.delete(key);
      else this.buckets.set(key, fresh);
    }
  }
}

export class ConcurrencySemaphore {
  constructor(max) {
    this.max = max;
    this.active = 0;
  }

  tryAcquire() {
    if (this.active >= this.max) return false;
    this.active += 1;
    return true;
  }

  release() {
    this.active = Math.max(0, this.active - 1);
  }
}

export const jobLimiter = new SlidingWindowLimiter({
  perMin: config.limits.jobsPerMin,
  perHour: config.limits.jobsPerHour,
});

export const jobSemaphore = new ConcurrencySemaphore(config.limits.maxConcurrentJobs);

const pruneInterval = setInterval(() => jobLimiter.prune(), 10 * 60_000);
pruneInterval.unref?.();
