import { dbRepository } from './db.repository.js';
import { logger } from '../observability/logger.js';
import { userRepository, UserRecord } from './user.repository.js';

export interface SessionRecord {
  id: string; // SHA-256 hash of opaque token
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  lastActiveAt: Date;
  ipAddress?: string;
  userAgent?: string;
  isRevoked: boolean;
  revokedAt?: Date | null;
  user?: UserRecord;
}

export interface CreateSessionInput {
  hashedToken: string;
  userId: string;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

export class SessionRepository {
  private memorySessions: Map<string, SessionRecord> = new Map();

  async createSession(input: CreateSessionInput): Promise<SessionRecord> {
    const now = new Date();
    const session: SessionRecord = {
      id: input.hashedToken,
      userId: input.userId,
      createdAt: now,
      expiresAt: input.expiresAt,
      lastActiveAt: now,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      isRevoked: false,
      revokedAt: null,
    };

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `INSERT INTO user_sessions (id, user_id, created_at, expires_at, last_active_at, ip_address, user_agent, is_revoked)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            session.id,
            session.userId,
            session.createdAt,
            session.expiresAt,
            session.lastActiveAt,
            session.ipAddress,
            session.userAgent,
            session.isRevoked,
          ]
        );
      } catch (err: any) {
        logger.warn('Database session insert failed, stored in memory fallback', { error: err.message });
      }
    }

    this.memorySessions.set(session.id, session);
    return session;
  }

  async findSessionByHash(hashedToken: string): Promise<SessionRecord | null> {
    let sessionRecord: SessionRecord | null = null;

    if (dbRepository.getIsConnected()) {
      try {
        const rows = await dbRepository.query<any>(
          `SELECT s.id, s.user_id AS "userId", s.created_at AS "createdAt",
                  s.expires_at AS "expiresAt", s.last_active_at AS "lastActiveAt",
                  s.ip_address AS "ipAddress", s.user_agent AS "userAgent",
                  s.is_revoked AS "isRevoked", s.revoked_at AS "revokedAt"
           FROM user_sessions s
           WHERE s.id = $1 AND s.is_revoked = FALSE AND s.expires_at > NOW()`,
          [hashedToken]
        );
        if (rows.length > 0) {
          sessionRecord = rows[0];
        }
      } catch (err: any) {
        logger.warn('Database findSessionByHash failed, using memory store', { error: err.message });
      }
    }

    if (!sessionRecord) {
      const memSession = this.memorySessions.get(hashedToken);
      if (memSession && !memSession.isRevoked && memSession.expiresAt > new Date()) {
        sessionRecord = memSession;
      }
    }

    if (!sessionRecord) {
      return null;
    }

    // Attach user record
    const user = await userRepository.findById(sessionRecord.userId);
    if (!user || !user.isActive) {
      return null;
    }

    sessionRecord.user = user;
    return sessionRecord;
  }

  async revokeSession(hashedToken: string): Promise<void> {
    const now = new Date();
    const session = this.memorySessions.get(hashedToken);
    if (session) {
      session.isRevoked = true;
      session.revokedAt = now;
    }

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `UPDATE user_sessions SET is_revoked = TRUE, revoked_at = $1 WHERE id = $2`,
          [now, hashedToken]
        );
      } catch {
        // Ignored
      }
    }
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    const now = new Date();
    for (const session of this.memorySessions.values()) {
      if (session.userId === userId) {
        session.isRevoked = true;
        session.revokedAt = now;
      }
    }

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `UPDATE user_sessions SET is_revoked = TRUE, revoked_at = $1 WHERE user_id = $2`,
          [now, userId]
        );
      } catch {
        // Ignored
      }
    }
  }

  async touchSession(hashedToken: string): Promise<void> {
    const now = new Date();
    const session = this.memorySessions.get(hashedToken);
    if (session) {
      session.lastActiveAt = now;
    }

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `UPDATE user_sessions SET last_active_at = $1 WHERE id = $2`,
          [now, hashedToken]
        );
      } catch {
        // Ignored
      }
    }
  }
}

export const sessionRepository = new SessionRepository();
