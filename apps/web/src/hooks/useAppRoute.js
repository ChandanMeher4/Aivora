import { useCallback, useEffect, useState } from 'react';
import { DEMO_PERFORMANCES } from '../lib/demos.js';

const DEMO_SLUGS = {
  'subtext-fine': 'hidden-subtext',
  'breakthrough-joy': 'quiet-breakthrough',
  'quiet-farewell': 'last-goodbye',
};

const SLUG_TO_DEMO_ID = Object.fromEntries(
  Object.entries(DEMO_SLUGS).map(([id, slug]) => [slug, id]),
);

export function getDemoPath(demoId) {
  const slug = DEMO_SLUGS[demoId];
  return slug ? `/demo/${slug}` : '/studio';
}

export function parseRoute(pathname = '/') {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/studio') {
    return { view: 'studio', demo: null, path: '/studio' };
  }
  if (clean.startsWith('/demo/')) {
    const slug = clean.slice('/demo/'.length);
    const demoId = SLUG_TO_DEMO_ID[slug];
    const demo = DEMO_PERFORMANCES.find((d) => d.id === demoId) || null;
    if (demo) {
      return { view: 'studio', demo, path: clean };
    }
  }
  return { view: 'landing', demo: null, path: '/' };
}

export function useAppRoute() {
  const [route, setRoute] = useState(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : parseRoute('/'),
  );

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((toPath) => {
    if (typeof window !== 'undefined' && window.location.pathname !== toPath) {
      window.history.pushState({}, '', toPath);
    }
    setRoute(parseRoute(toPath));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return { route, navigate };
}
