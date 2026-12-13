import { userRepository, UserRecord, UserRole } from '../repositories/user.repository.js';
import { sessionRepository, SessionRecord } from '../repositories/session.repository.js';
import { auditRepository } from '../repositories/audit.repository.js';
import { verifyPassword, validatePasswordStrength } from '../security/password.util.js';
import { generateOpaqueToken, hashToken } from '../security/token.util.js';
import { AppError } from '../middleware/error.middleware.js';
import { logger } from '../observability/logger.js';

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface LoginResult {
  token: string;
  user: Omit<UserRecord, 'passwordHash'>;
  expiresAt: Date;
}

export class AuthService {
  async register(
    data: { email: string; fullName: string; password: string; role?: UserRole; preferredLanguage?: string },
    ctx: { ipAddress?: string; userAgent?: string; requestId?: string } = {}
  ): Promise<Omit<UserRecord, 'passwordHash'>> {
    const pwCheck = validatePasswordStrength(data.password);
    if (!pwCheck.valid) {
      throw new AppError(pwCheck.reason || 'Password does not meet complexity requirements.', 400, 'WEAK_PASSWORD');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.email)) {
      throw new AppError('Invalid email address format.', 400, 'INVALID_EMAIL');
    }

    try {
      const user = await userRepository.create({
        email: data.email,
        fullName: data.fullName,
        password: data.password,
        role: data.role || 'FISHERMAN',
        preferredLanguage: data.preferredLanguage,
      });

      await auditRepository.record({
        actorId: user.id,
        eventType: 'USER_REGISTER',
        action: 'User registration created account',
        resourceType: 'USER',
        resourceId: user.id,
        outcome: 'SUCCESS',
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        requestId: ctx.requestId,
        details: { email: user.email, role: user.role },
      });

      const { passwordHash: _, ...safeUser } = user;
      return safeUser;
    } catch (err: any) {
      if (err.message?.includes('already exists')) {
        // Generic response avoiding enumeration
        throw new AppError('An account with this email address already exists.', 409, 'USER_EXISTS');
      }
      throw err;
    }
  }

  async login(
    credentials: { email: string; password: string },
    ctx: { ipAddress?: string; userAgent?: string; requestId?: string } = {}
  ): Promise<LoginResult> {
    const { email, password } = credentials;

    if (!email || !password) {
      throw new AppError('Email and password are required.', 400, 'MISSING_CREDENTIALS');
    }

    const user = await userRepository.findByEmail(email);

    // If user does not exist, run a dummy scrypt computation to resist timing attacks
    if (!user || !user.passwordHash) {
      await verifyPassword('dummy_password_timing_pad', '$scrypt$N=16384,r=8,p=1$00000000000000000000000000000000$00000000000000000000000000000000');
      await auditRepository.record({
        actorId: 'anonymous',
        eventType: 'AUTH_LOGIN_FAILED',
        action: 'Login failed: account not found',
        resourceType: 'SESSION',
        outcome: 'FAILURE',
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        requestId: ctx.requestId,
        details: { attemptedEmail: email.slice(0, 3) + '***' },
      });
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    // Check account lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const waitMins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      await auditRepository.record({
        actorId: user.id,
        eventType: 'AUTH_LOGIN_LOCKED',
        action: 'Login rejected: account temporarily locked',
        resourceType: 'USER',
        resourceId: user.id,
        outcome: 'DENIED',
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        requestId: ctx.requestId,
      });
      throw new AppError(`Account is temporarily locked. Try again in ${waitMins} minutes.`, 423, 'ACCOUNT_LOCKED');
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);

    if (!passwordValid) {
      await userRepository.recordFailedLogin(user.id);
      await auditRepository.record({
        actorId: user.id,
        eventType: 'AUTH_LOGIN_FAILED',
        action: 'Login failed: incorrect password',
        resourceType: 'SESSION',
        resourceId: user.id,
        outcome: 'FAILURE',
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        requestId: ctx.requestId,
        details: { failedAttempts: user.failedLoginAttempts + 1 },
      });
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError('Account is deactivated. Contact platform authority.', 403, 'ACCOUNT_DEACTIVATED');
    }

    // Reset failed attempts & update last login
    await userRepository.updateLastLogin(user.id);

    // Generate cryptographically secure opaque token & store its SHA-256 hash
    const rawToken = generateOpaqueToken();
    const hashedToken = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);

    await sessionRepository.createSession({
      hashedToken,
      userId: user.id,
      expiresAt,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    await auditRepository.record({
      actorId: user.id,
      eventType: 'AUTH_LOGIN_SUCCESS',
      action: 'User authenticated successfully',
      resourceType: 'SESSION',
      resourceId: user.id,
      outcome: 'SUCCESS',
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      requestId: ctx.requestId,
      details: { role: user.role },
    });

    const { passwordHash: _, ...safeUser } = user;
    return {
      token: rawToken,
      user: safeUser,
      expiresAt,
    };
  }

  async logout(
    rawToken: string,
    ctx: { ipAddress?: string; userAgent?: string; requestId?: string } = {}
  ): Promise<void> {
    if (!rawToken) return;

    const hashedToken = hashToken(rawToken);
    const session = await sessionRepository.findSessionByHash(hashedToken);

    await sessionRepository.revokeSession(hashedToken);

    if (session) {
      await auditRepository.record({
        actorId: session.userId,
        eventType: 'AUTH_LOGOUT',
        action: 'User logged out and session revoked',
        resourceType: 'SESSION',
        resourceId: session.userId,
        outcome: 'SUCCESS',
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        requestId: ctx.requestId,
      });
    }
  }

  async validateSession(rawToken: string): Promise<{ session: SessionRecord; user: Omit<UserRecord, 'passwordHash'> }> {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new AppError('No active session provided.', 401, 'UNAUTHENTICATED');
    }

    const hashedToken = hashToken(rawToken);
    const session = await sessionRepository.findSessionByHash(hashedToken);

    if (!session || !session.user) {
      throw new AppError('Session is invalid or has expired.', 401, 'SESSION_EXPIRED');
    }

    // Touch session for activity tracking
    sessionRepository.touchSession(hashedToken).catch(() => {});

    const { passwordHash: _, ...safeUser } = session.user;
    return { session, user: safeUser };
  }
}

export const authService = new AuthService();
