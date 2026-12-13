import { Request, Response, NextFunction } from 'express';
import { logger } from '../observability/logger.js';

export class AppError extends Error {
  public statusCode: number;
  public code: string;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function errorMiddleware(
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const errorCode = err instanceof AppError ? err.code : 'INTERNAL_SERVER_ERROR';
  const requestId = req.id || 'unknown';

  logger.error(`Unhandled error: ${err.message}`, {
    errorName: err.name,
    stack: err.stack,
    path: req.originalUrl,
  }, requestId);

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: err.message || 'An unexpected error occurred',
      requestId,
      timestamp: new Date().toISOString(),
    },
  });
}
