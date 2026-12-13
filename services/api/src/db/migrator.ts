import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getPool } from './pool.js';
import { logger } from '../observability/logger.js';

export interface MigrationResult {
  version: string;
  status: 'APPLIED' | 'SKIPPED' | 'FAILED';
  durationMs?: number;
  error?: string;
}

export interface MigratorStatus {
  totalMigrations: number;
  appliedCount: number;
  pendingCount: number;
  history: { version: string; appliedAt: string }[];
  results: MigrationResult[];
}

export class DatabaseMigrator {
  private migrationsDir: string;

  constructor(migrationsDir?: string) {
    this.migrationsDir = migrationsDir || path.resolve(process.cwd(), '../../database/migrations');
    if (!fs.existsSync(this.migrationsDir)) {
      // Fallback relative to services/api
      const altDir = path.resolve(process.cwd(), 'database/migrations');
      if (fs.existsSync(altDir)) {
        this.migrationsDir = altDir;
      }
    }
  }

  async runMigrations(): Promise<MigratorStatus> {
    const pool = getPool();
    const client = await pool.connect();
    const results: MigrationResult[] = [];

    try {
      // 1. Ensure migrations ledger exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version VARCHAR(64) PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            checksum VARCHAR(64)
        );
      `);

      // 2. Fetch already applied versions
      const appliedRes = await client.query<{ version: string; applied_at: Date }>(
        'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC'
      );
      const appliedSet = new Set(appliedRes.rows.map(r => r.version));
      const history = appliedRes.rows.map(r => ({
        version: r.version,
        appliedAt: r.applied_at.toISOString(),
      }));

      // 3. Scan migrations folder
      if (!fs.existsSync(this.migrationsDir)) {
        throw new Error(`Migrations directory not found at ${this.migrationsDir}`);
      }

      const files = fs
        .readdirSync(this.migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort();

      for (const file of files) {
        if (appliedSet.has(file)) {
          results.push({ version: file, status: 'SKIPPED' });
          continue;
        }

        const filePath = path.join(this.migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf-8');
        const checksum = crypto.createHash('sha256').update(sql).digest('hex').slice(0, 16);

        const start = Date.now();
        try {
          await client.query('BEGIN');
          await client.query(sql);
          await client.query(
            'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)',
            [file, checksum]
          );
          await client.query('COMMIT');

          const durationMs = Date.now() - start;
          results.push({ version: file, status: 'APPLIED', durationMs });
          history.push({ version: file, appliedAt: new Date().toISOString() });
          logger.info(`Applied database migration: ${file}`, { durationMs });
        } catch (err: any) {
          await client.query('ROLLBACK');
          results.push({ version: file, status: 'FAILED', error: err.message });
          logger.error(`Migration failed on ${file}: ${err.message}`);
          throw new Error(`Migration ${file} failed: ${err.message}`);
        }
      }

      const appliedCount = results.filter(r => r.status === 'APPLIED').length;
      const pendingCount = files.length - appliedSet.size - appliedCount;

      return {
        totalMigrations: files.length,
        appliedCount: appliedSet.size + appliedCount,
        pendingCount: Math.max(0, pendingCount),
        history,
        results,
      };
    } finally {
      client.release();
    }
  }
}

export const migrator = new DatabaseMigrator();
