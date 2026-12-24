import { isAbortError } from './errors.js';

export async function withRetry(fn, { retries = 2, baseDelayMs = 400, signal, shouldRetry } = {}) {
  let attempt = 0;
  while (true) {
    if (signal?.aborted) {
      const err = new Error('Operation cancelled');
      err.name = 'AbortError';
      throw err;
    }
    try {
      return await fn(attempt);
    } catch (err) {
      if (isAbortError(err) || attempt >= retries) throw err;
      const retryable = shouldRetry ? shouldRetry(err) : isTransientError(err);
      if (!retryable) throw err;

      const delay = baseDelayMs * 2 ** attempt + Math.floor(Math.random() * 150);
      await sleep(delay, signal);
      attempt += 1;
    }
  }
}

export function isTransientError(err) {
  const status = err?.status || err?.response?.status;
  if (status === 429 || (status >= 500 && status <= 599)) return true;
  if (err?.code === 'ECONNRESET' || err?.code === 'ETIMEDOUT' || err?.code === 'ENOTFOUND') return true;
  return false;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    if (signal) {
      const onAbort = () => {
        clearTimeout(timer);
        const err = new Error('Operation cancelled');
        err.name = 'AbortError';
        reject(err);
      };
      signal.addEventListener('abort', onAbort, { once: true });
      timer.unref?.();
    }
  });
}

export function mergeSignals(...signals) {
  const active = signals.filter(Boolean);
  if (active.length === 0) return undefined;
  if (active.length === 1) return active[0];
  return AbortSignal.any(active);
}
