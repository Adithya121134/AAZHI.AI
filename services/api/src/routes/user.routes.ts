import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole, requireOwnershipOrRole } from '../middleware/rbac.middleware.js';
import { userRepository } from '../repositories/user.repository.js';
import { AppError } from '../middleware/error.middleware.js';

export const userRouter: Router = Router();

// List users (Admin and Authority roles only)
userRouter.get(
  '/',
  requireAuth,
  requireRole('ADMIN', 'AUTHORITY'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 50;
      const offset = parseInt(req.query.offset as string, 10) || 0;

      const users = await userRepository.listUsers(limit, offset);

      res.status(200).json({
        success: true,
        data: { users },
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Get user profile (Self ownership or Admin/Authority)
userRouter.get(
  '/:id',
  requireAuth,
  requireOwnershipOrRole('id', 'ADMIN', 'AUTHORITY'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userRepository.findById(req.params.id);
      if (!user) {
        return next(new AppError('User not found.', 404, 'NOT_FOUND'));
      }

      const { passwordHash: _, ...safeUser } = user;
      res.status(200).json({
        success: true,
        data: { user: safeUser },
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  }
);
