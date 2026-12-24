import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, assertStartupSecrets } from './config/env.js';
import { createCorsOptions } from './middleware/originCheck.js';
import { createHttpRateLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { sessionRouter } from './routes/session.js';
import { attachWebSocketServer } from './ws/socketServer.js';
import { logger } from './utils/logger.js';

assertStartupSecrets(logger);

const app = express();

if (config.trustProxy > 0) {
  app.set('trust proxy', config.trustProxy);
}

app.disable('x-powered-by');
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false, // API-only server (no HTML served)
  }),
);
app.use(cors(createCorsOptions()));
app.use(express.json({ limit: '64kb' }));
app.use('/api', createHttpRateLimiter());

app.use('/api', healthRouter);
app.use('/api', sessionRouter);
// Keep legacy /health alias for simple platform probes
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});
app.use(errorHandler);

const server = http.createServer(app);
const { wss } = attachWebSocketServer(server);

server.listen(config.port, () => {
  logger.info(
    {
      port: config.port,
      wsPath: '/ws',
      voiceCloneEnabled: config.xtts.enabled,
      requiresTicket: config.security.requireTicket,
      allowedOrigins: config.allowedOrigins,
    },
    'AIvora API server listening',
  );
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down gracefully');

  for (const client of wss.clients) {
    client.close(1001, 'Server shutting down');
  }
  wss.close(() => {
    server.close(() => process.exit(0));
  });

  setTimeout(() => process.exit(1), 10_000).unref?.();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
