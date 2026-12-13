import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../repositories/user.repository.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { AppError } from './error.middleware.js';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(new AppError('Authentication required to access this resource.', 401, 'UNAUTHENTICATED'));
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required to access this resource.', 401, 'UNAUTHENTICATED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      // Record permission violation in audit log
      auditRepository.record({
        actorId: req.user.id,
        eventType: 'RBAC_DENIED',
        action: `Access denied: requires [${allowedRoles.join(', ')}], current [${req.user.role}]`,
        resourceType: 'ENDPOINT',
        resourceId: req.originalUrl,
        outcome: 'DENIED',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: (req as any).id,
        details: { userRole: req.user.role, requiredRoles: allowedRoles, path: req.path },
      }).catch(() => {});

      return next(
        new AppError(
          `Access forbidden: You do not possess the required role (${allowedRoles.join(' or ')}).`,
          403,
          'FORBIDDEN'
        )
      );
    }

    next();
  };
}

export function requireOwnershipOrRole(paramIdName: string, ...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required to access this resource.', 401, 'UNAUTHENTICATED'));
    }

    const targetId = req.params[paramIdName];
    const isOwner = req.user.id === targetId;
    const hasPrivilegedRole = allowedRoles.includes(req.user.role);

    if (!isOwner && !hasPrivilegedRole) {
      auditRepository.record({
        actorId: req.user.id,
        eventType: 'CROSS_USER_ACCESS_DENIED',
        action: `Attempted to access resource owned by ${targetId}`,
        resourceType: 'USER_RESOURCE',
        resourceId: targetId,
        outcome: 'DENIED',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: (req as any).id,
      }).catch(() => {});

      return next(
        new AppError('Access denied: You do not have permission to view or modify another user\'s records.', 403, 'FORBIDDEN')
      );
    }

    next();
  };
}
