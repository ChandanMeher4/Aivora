import pino from 'pino';
import { config } from '../config/env.js';

export const logger = pino({
  level: config.logLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.apiKey',
      '*.token',
      '*.secret',
      '*.password',
      ...(config.isProd ? ['*.transcript', '*.text'] : []),
    ],
    censor: '[REDACTED]',
  },
  base: { service: 'aivora-api', env: config.env },
});
