import { logger } from '../utils/logger.js';
import { AppError } from '../utils/errors.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err?.message === 'Origin not allowed by CORS') {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }

  const status = err instanceof AppError ? err.status : 500;
  const message = err instanceof AppError ? err.clientMessage : 'Internal server error';

  logger.error({ err, path: req.path, method: req.method, status }, 'HTTP request error');
  res.status(status).json({ error: message });
}
