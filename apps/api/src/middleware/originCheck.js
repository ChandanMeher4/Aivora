import { config } from '../config/env.js';

export function isOriginAllowed(origin) {
  // Allow missing origin only in non-production (e.g. curl/health probes/CLI)
  if (!origin) return !config.isProd;
  return config.allowedOrigins.includes(origin);
}

export function createCorsOptions() {
  return {
    origin(origin, callback) {
      if (!origin || isOriginAllowed(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  };
}
