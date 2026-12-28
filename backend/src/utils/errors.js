export class AppError extends Error {
  constructor(status, message, code = 'ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, details = null) => new AppError(400, message, 'BAD_REQUEST', details);
export const unauthorized = (message = 'Authentication required') => new AppError(401, message, 'UNAUTHORIZED');
export const forbidden = (message = 'Permission denied') => new AppError(403, message, 'FORBIDDEN');
export const notFoundErr = (message = 'Resource not found') => new AppError(404, message, 'NOT_FOUND');
export const conflict = (message = 'Resource conflict') => new AppError(409, message, 'CONFLICT');
