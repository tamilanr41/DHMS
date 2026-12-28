import { AppError } from '../utils/errors.js';

export function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, _next) {
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }

  // PostgreSQL unique violation / FK violation
  if (err?.code === '23505') {
    return res.status(409).json({
      ok: false,
      error: { code: 'CONFLICT', message: 'A record with that unique value already exists.' },
    });
  }
  if (err?.code === '23503') {
    return res.status(400).json({
      ok: false,
      error: { code: 'INVALID_REFERENCE', message: 'Referenced record does not exist.' },
    });
  }

  const status = Number.isInteger(err?.status) ? err.status : 500;
  if (status >= 500) {
    console.error('[api-error]', req.method, req.originalUrl, err?.message || err);
  }

  return res.status(status).json({
    ok: false,
    error: {
      code: err?.code || (status >= 500 ? 'INTERNAL_ERROR' : 'ERROR'),
      message: status >= 500 ? 'Internal server error' : err?.message || 'Request failed',
      ...(err?.details ? { details: err.details } : {}),
    },
  });
}
