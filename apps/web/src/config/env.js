const configuredApi = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const configuredWs = (import.meta.env.VITE_WS_URL || '').replace(/\/+$/, '');

export function getApiBaseUrl() {
  if (configuredApi) return configuredApi;
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:8080';
}

export function getWsUrl(ticket) {
  let base;
  if (configuredWs) {
    base = configuredWs;
  } else if (configuredApi) {
    base = configuredApi.replace(/^http/i, 'ws') + '/ws';
  } else if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    base = `${proto}//${window.location.host}/ws`;
  } else {
    base = 'ws://localhost:8080/ws';
  }

  if (ticket) {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}ticket=${encodeURIComponent(ticket)}`;
  }
  return base;
}

export const AVATAR_URL =
  import.meta.env.VITE_AVATAR_URL ||
  'https://cdn.jsdelivr.net/gh/met4citizen/TalkingHead@1.8/avatars/brunette.glb';

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
