import { Router, Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service.js';
import { authRateLimiter } from '../middleware/rate-limiter.middleware.js';
import { requireAuth } from '../middleware/rbac.middleware.js';
import { SESSION_COOKIE_NAME, extractSessionToken } from '../middleware/auth.middleware.js';

export const authRouter: Router = Router();

// 1. User Registration
authRouter.post('/register', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, fullName, password, role, preferredLanguage } = req.body || {};
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    const userAgent = req.headers['user-agent'];
    const requestId = (req as any).id;

    const user = await authService.register(
      { email, fullName, password, role, preferredLanguage },
      { ipAddress, userAgent, requestId }
    );

    res.status(201).json({
      success: true,
      data: { user },
      meta: { timestamp: new Date().toISOString() },
    });
  } catch (err) {
    next(err);
  }
});

// 2. User Login
authRouter.post('/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body || {};
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    const userAgent = req.headers['user-agent'];
    const requestId = (req as any).id;

    const result = await authService.login(
      { email, password },
      { ipAddress, userAgent, requestId }
    );

    // Set secure, server-side HTTP-only cookie
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie(SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/',
    });

    res.status(200).json({
      success: true,
      data: {
        token: result.token, // Also return in body for mobile / header-based API clients
        user: result.user,
        expiresAt: result.expiresAt.toISOString(),
      },
      meta: { timestamp: new Date().toISOString() },
    });
  } catch (err) {
    next(err);
  }
});

// 3. User Logout
authRouter.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = extractSessionToken(req);
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    const userAgent = req.headers['user-agent'];
    const requestId = (req as any).id;

    if (token) {
      await authService.logout(token, { ipAddress, userAgent, requestId });
    }

    // Clear session cookie
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    res.status(200).json({
      success: true,
      data: { message: 'Logged out successfully.' },
      meta: { timestamp: new Date().toISOString() },
    });
  } catch (err) {
    next(err);
  }
});

// 4. Current User Session Check
authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
      session: req.session
        ? {
            createdAt: req.session.createdAt.toISOString(),
            expiresAt: req.session.expiresAt.toISOString(),
            lastActiveAt: req.session.lastActiveAt.toISOString(),
          }
        : undefined,
    },
    meta: { timestamp: new Date().toISOString() },
  });
});
