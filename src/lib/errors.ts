/**
 * Typed domain error for clean HTTP status mapping without leaking internals.
 */
export class DomainError extends Error {
  readonly statusCode: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    statusCode: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
