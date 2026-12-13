import crypto from 'crypto';
import { dbRepository } from './db.repository.js';
import { logger } from '../observability/logger.js';
import { hashPassword } from '../security/password.util.js';

export type UserRole = 'FISHERMAN' | 'RESEARCHER' | 'AUTHORITY' | 'ADMIN';

export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  maskedPhone?: string;
  role: UserRole;
  preferredLanguage: string;
  passwordHash?: string;
  isActive: boolean;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  email: string;
  fullName: string;
  password: string;
  role?: UserRole;
  maskedPhone?: string;
  preferredLanguage?: string;
}

export class UserRepository {
  // In-memory fallback registry for offline development / unit tests
  private memoryUsers: Map<string, UserRecord> = new Map();
  private initialized = false;

  constructor() {
    this.initDefaultUsers();
  }

  private async initDefaultUsers(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // Seed development accounts with secure hashes
    const defaultPassword = 'Password123!';
    const devHash = await hashPassword(defaultPassword);

    const seeds: Omit<UserRecord, 'createdAt' | 'updatedAt' | 'failedLoginAttempts'>[] = [
      {
        id: '11111111-1111-4111-a111-111111111111',
        email: 'fisherman@aazhi.gov.in',
        fullName: 'Murugan Fisherman (முருகன்)',
        role: 'FISHERMAN',
        preferredLanguage: 'ta',
        passwordHash: devHash,
        isActive: true,
      },
      {
        id: '22222222-2222-4222-a222-222222222222',
        email: 'researcher@aazhi.gov.in',
        fullName: 'Dr. Priya Anbarasan (பிரியா)',
        role: 'RESEARCHER',
        preferredLanguage: 'en',
        passwordHash: devHash,
        isActive: true,
      },
      {
        id: '33333333-3333-4333-a333-333333333333',
        email: 'authority@aazhi.gov.in',
        fullName: 'Commander K. Sundaram (சுந்தரம்)',
        role: 'AUTHORITY',
        preferredLanguage: 'ta',
        passwordHash: devHash,
        isActive: true,
      },
      {
        id: '44444444-4444-4444-a444-444444444444',
        email: 'admin@aazhi.gov.in',
        fullName: 'System Administrator (நிர்வாகி)',
        role: 'ADMIN',
        preferredLanguage: 'en',
        passwordHash: devHash,
        isActive: true,
      },
    ];

    for (const seed of seeds) {
      this.memoryUsers.set(seed.id, {
        ...seed,
        failedLoginAttempts: 0,
        createdAt: new Date('2026-10-18T00:00:00Z'),
        updatedAt: new Date('2026-10-18T00:00:00Z'),
      });
    }
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    await this.initDefaultUsers();
    const normalized = email.toLowerCase().trim();

    if (dbRepository.getIsConnected()) {
      try {
        const rows = await dbRepository.query<any>(
          `SELECT id, email, full_name AS "fullName", masked_phone AS "maskedPhone",
                  role, preferred_language AS "preferredLanguage", password_hash AS "passwordHash",
                  is_active AS "isActive", failed_login_attempts AS "failedLoginAttempts",
                  locked_until AS "lockedUntil", last_login_at AS "lastLoginAt",
                  created_at AS "createdAt", updated_at AS "updatedAt"
           FROM users WHERE LOWER(email) = $1`,
          [normalized]
        );
        return rows[0] || null;
      } catch (err: any) {
        logger.warn('Database findByEmail failed, using memory store', { error: err.message });
      }
    }

    // Fallback search
    for (const user of this.memoryUsers.values()) {
      if (user.email.toLowerCase() === normalized) {
        return user;
      }
    }
    return null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    await this.initDefaultUsers();

    if (dbRepository.getIsConnected()) {
      try {
        const rows = await dbRepository.query<any>(
          `SELECT id, email, full_name AS "fullName", masked_phone AS "maskedPhone",
                  role, preferred_language AS "preferredLanguage", password_hash AS "passwordHash",
                  is_active AS "isActive", failed_login_attempts AS "failedLoginAttempts",
                  locked_until AS "lockedUntil", last_login_at AS "lastLoginAt",
                  created_at AS "createdAt", updated_at AS "updatedAt"
           FROM users WHERE id = $1`,
          [id]
        );
        return rows[0] || null;
      } catch (err: any) {
        logger.warn('Database findById failed, using memory store', { error: err.message });
      }
    }

    return this.memoryUsers.get(id) || null;
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    await this.initDefaultUsers();
    const normalized = input.email.toLowerCase().trim();

    const existing = await this.findByEmail(normalized);
    if (existing) {
      throw new Error(`User with email ${normalized} already exists.`);
    }

    const passwordHash = await hashPassword(input.password);
    const userId = crypto.randomUUID();
    const now = new Date();

    const newUser: UserRecord = {
      id: userId,
      email: normalized,
      fullName: input.fullName.trim(),
      role: input.role || 'FISHERMAN',
      maskedPhone: input.maskedPhone,
      preferredLanguage: input.preferredLanguage || 'ta',
      passwordHash,
      isActive: true,
      failedLoginAttempts: 0,
      createdAt: now,
      updatedAt: now,
    };

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `INSERT INTO users (id, email, full_name, role, masked_phone, preferred_language, password_hash, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            newUser.id,
            newUser.email,
            newUser.fullName,
            newUser.role,
            newUser.maskedPhone,
            newUser.preferredLanguage,
            newUser.passwordHash,
            newUser.isActive,
            newUser.createdAt,
            newUser.updatedAt,
          ]
        );
      } catch (err: any) {
        logger.warn('Database user insert failed, stored in memory store', { error: err.message });
      }
    }

    this.memoryUsers.set(newUser.id, newUser);
    return newUser;
  }

  async updateLastLogin(id: string): Promise<void> {
    const now = new Date();
    const user = this.memoryUsers.get(id);
    if (user) {
      user.lastLoginAt = now;
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
    }

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `UPDATE users SET last_login_at = $1, failed_login_attempts = 0, locked_until = NULL, updated_at = $1 WHERE id = $2`,
          [now, id]
        );
      } catch {
        // Ignored
      }
    }
  }

  async recordFailedLogin(id: string): Promise<void> {
    const user = this.memoryUsers.get(id);
    if (user) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        // Lock account for 15 minutes after 5 consecutive failures
        user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        logger.warn('User account locked due to repeated failed logins', { userId: id });
      }
    }

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `UPDATE users SET failed_login_attempts = failed_login_attempts + 1, updated_at = NOW() WHERE id = $1`,
          [id]
        );
      } catch {
        // Ignored
      }
    }
  }

  async listUsers(limit = 50, offset = 0): Promise<UserRecord[]> {
    await this.initDefaultUsers();

    if (dbRepository.getIsConnected()) {
      try {
        const rows = await dbRepository.query<any>(
          `SELECT id, email, full_name AS "fullName", masked_phone AS "maskedPhone",
                  role, preferred_language AS "preferredLanguage",
                  is_active AS "isActive", last_login_at AS "lastLoginAt",
                  created_at AS "createdAt", updated_at AS "updatedAt"
           FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
          [limit, offset]
        );
        return rows;
      } catch {
        // Fallback to memory
      }
    }

    return Array.from(this.memoryUsers.values())
      .slice(offset, offset + limit)
      .map(u => ({ ...u, passwordHash: undefined }));
  }
}

export const userRepository = new UserRepository();
