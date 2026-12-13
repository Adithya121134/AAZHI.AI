import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { requestIdMiddleware } from './middleware/request-id.middleware.js';
import { loggingMiddleware } from './middleware/logging.middleware.js';
import { securityHeadersMiddleware } from './middleware/security-headers.middleware.js';
import { authMiddleware } from './middleware/auth.middleware.js';
import { errorMiddleware, AppError } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';

export function createApp(): Express {
  const app: Express = express();

  // 1. Security Headers (OWASP)
  app.use(securityHeadersMiddleware);

  // 2. CORS with Credentials (explicit origin, no wildcard credentials)
  app.use(cors({
    origin: config.corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id', 'x-csrf-token'],
  }));

  // 3. Body & Cookie Parsers
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // 4. Observability & Request Tracing
  app.use(requestIdMiddleware);
  app.use(loggingMiddleware);

  // 5. Authentication & Session Resolution
  app.use(authMiddleware);

  // 6. Mount Application Routes
  app.use(apiRouter);

  // 7. 404 Unknown Route Handler
  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
  });

  // 8. Central Error Handler
  app.use(errorMiddleware);

  return app;
}

export const app: Express = createApp();
