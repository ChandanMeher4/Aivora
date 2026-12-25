import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise = null;

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile), { once: true });
      existing.addEventListener('error', () => reject(new Error('Turnstile failed to load')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Turnstile unavailable after load'));
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Could not load Cloudflare Turnstile script'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export default function TurnstileWidget({ siteKey, resetKey = 0, onVerify, onExpire, onError }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const callbacksRef = useRef({ onVerify, onExpire, onError });
  useEffect(() => {
    callbacksRef.current = { onVerify, onExpire, onError };
  }, [onVerify, onExpire, onError]);

  useEffect(() => {
    if (!siteKey) return undefined;
    let cancelled = false;

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        setLoadFailed(false);
        if (widgetIdRef.current !== null) {
          turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          callback: (token) => callbacksRef.current.onVerify?.(token),
          'expired-callback': () => callbacksRef.current.onExpire?.(),
          'error-callback': () =>
            callbacksRef.current.onError?.('Security check encountered an error. Please retry.'),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true);
          callbacksRef.current.onError?.(
            'Could not load verification. Check content blockers and refresh the page.',
          );
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore removal race
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset race
      }
    }
  }, [resetKey]);

  return (
    <div className="rounded-[8px] border border-[var(--divider)] bg-[var(--surface-paper)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[var(--ink)]">
          <ShieldCheck className="w-4 h-4 text-[var(--state-connected)] shrink-0" aria-hidden="true" />
          <p className="text-[13.5px] font-medium">Connect to the live studio</p>
        </div>
        <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
          Complete the quick security check to process your recording. Sample performances work immediately.
        </p>
        {loadFailed && (
          <p className="text-[12px] text-[var(--state-notice)] mt-1">
            Verification could not load. Please disable strict blockers or open a demo.
          </p>
        )}
      </div>
      <div ref={containerRef} className="min-h-[65px] shrink-0 flex items-center" />
    </div>
  );
}
