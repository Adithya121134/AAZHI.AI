import { Router, Request, Response } from 'express';
import { systemService } from '../services/system.service.js';

export const systemRouter = Router();

// System info
systemRouter.get('/system/info', (_req: Request, res: Response) => {
  const info = systemService.getSystemInfo();
  res.status(200).json(info);
});
