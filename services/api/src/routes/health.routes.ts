import { Router, Request, Response } from 'express';
import { systemService } from '../services/system.service.js';

export const healthRouter = Router();

// Liveness probe
healthRouter.get('/health', (_req: Request, res: Response) => {
  const health = systemService.getHealth();
  res.status(200).json(health);
});

// Readiness probe
healthRouter.get('/ready', async (_req: Request, res: Response) => {
  const readiness = await systemService.getReadiness();
  const statusCode = readiness.ready ? 200 : 503;
  res.status(statusCode).json(readiness);
});
