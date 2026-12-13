import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service.js';
import { UserRecord, UserRole } from '../repositories/user.repository.js';
import { SessionRecord } from '../repositories/session.repository.js';

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: Omit<UserRecord, 'passwordHash'>;
      session?: SessionRecord;
      sessionToken?: string;
    }
  }
}

export const SESSION_COOKIE_NAME = 'aazhi_session';

export function extractSessionToken(req: Request): string | null {
  // 1. Check cookies (signed or plain)
  if (req.cookies && req.cookies[SESSION_COOKIE_NAME]) {
    return req.cookies[SESSION_COOKIE_NAME];
  }
  if (req.signedCookies && req.signedCookies[SESSION_COOKIE_NAME]) {
    return req.signedCookies[SESSION_COOKIE_NAME];
  }

  // 2. Check Authorization Header: Bearer <token>
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  return null;
}

export async function authMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractSessionToken(req);
  if (!token) {
    return next();
  }

  try {
    const { session, user } = await authService.validateSession(token);
    req.user = user;
    req.session = session;
    req.sessionToken = token;
    next();
  } catch {
    // Invalid or expired session; request remains unauthenticated
    next();
  }
}
