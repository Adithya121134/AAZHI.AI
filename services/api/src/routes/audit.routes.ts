import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../middleware/rbac.middleware.js';
import { auditRepository, AuditOutcome } from '../repositories/audit.repository.js';

export const auditRouter: Router = Router();

// Retrieve audit logs (Admin and Authority roles only)
auditRouter.get(
  '/logs',
  requireAuth,
  requireRole('ADMIN', 'AUTHORITY'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 50;
      const offset = parseInt(req.query.offset as string, 10) || 0;
      const actorId = req.query.actorId as string | undefined;
      const eventType = req.query.eventType as string | undefined;
      const outcome = req.query.outcome as AuditOutcome | undefined;

      const result = await auditRepository.query({
        limit,
        offset,
        actorId,
        eventType,
        outcome,
      });

      res.status(200).json({
        success: true,
        data: {
          logs: result.logs,
          pagination: {
            total: result.total,
            limit,
            offset,
          },
        },
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  }
);
