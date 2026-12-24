import { ERROR_CODES } from '@aivora/shared/protocol';

export class AppError extends Error {
  constructor(code, clientMessage, { status = 500, cause } = {}) {
    super(clientMessage);
    this.name = 'AppError';
    this.code = code || ERROR_CODES.INTERNAL_ERROR;
    this.clientMessage = clientMessage;
    this.status = status;
    this.cause = cause;
  }
}

export function isAbortError(err) {
  return err?.name === 'AbortError' || err?.code === 'ABORT_ERR' || err?.code === ERROR_CODES.CANCELLED;
}

export function toClientError(err) {
  if (err instanceof AppError) {
    return { code: err.code, error: err.clientMessage };
  }
  if (isAbortError(err)) {
    return { code: ERROR_CODES.CANCELLED, error: 'Processing was cancelled.' };
  }
  return { code: ERROR_CODES.INTERNAL_ERROR, error: 'An unexpected server error occurred. Please try again.' };
}
