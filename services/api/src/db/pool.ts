import pg from 'pg';
import { config } from '../config/index.js';
import { logger } from '../observability/logger.js';

const { Pool } = pg;

export interface DatabasePoolConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password?: string;
  ssl?: boolean | { rejectUnauthorized: boolean };
  max?: number;
  connectionTimeoutMillis?: number;
  idleTimeoutMillis?: number;
}

let poolInstance: pg.Pool | null = null;

export function getDatabaseConfig(): DatabasePoolConfig {
  return {
    host: process.env.DB_HOST || config.db.host,
    port: parseInt(process.env.DB_PORT || String(config.db.port), 10),
    database: process.env.DB_NAME || config.db.name,
    user: process.env.DB_USER || config.db.user,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    max: 10,
    connectionTimeoutMillis: 3000,
    idleTimeoutMillis: 10000,
  };
}

export function getPool(): pg.Pool {
  if (!poolInstance) {
    const dbConfig = getDatabaseConfig();
    poolInstance = new Pool(dbConfig);

    poolInstance.on('error', (err) => {
      logger.error('Unexpected error on idle PostgreSQL client', { error: err.message });
    });
  }
  return poolInstance;
}

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<pg.QueryResult<T>> {
  const pool = getPool();
  const start = Date.now();
  try {
    const res = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    if (duration > 500) {
      logger.warn('Slow database query detected', { durationMs: duration, text: text.slice(0, 100) });
    }
    return res;
  } catch (err: any) {
    logger.error('Database query execution error', {
      error: err.message,
      code: err.code,
      querySnippet: text.slice(0, 80),
    });
    throw err;
  }
}

export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  engine: string;
  host: string;
  database: string;
  latencyMs?: number;
  error?: string;
}> {
  const dbConfig = getDatabaseConfig();
  const startTime = Date.now();

  try {
    const pool = getPool();
    const client = await pool.connect();
    try {
      const result = await client.query('SELECT version() AS version, 1 AS alive');
      const versionStr = result.rows[0]?.version || 'PostgreSQL';
      return {
        connected: true,
        engine: versionStr.split(' on ')[0],
        host: `${dbConfig.host}:${dbConfig.port}`,
        database: dbConfig.database,
        latencyMs: Date.now() - startTime,
      };
    } finally {
      client.release();
    }
  } catch (err: any) {
    return {
      connected: false,
      engine: 'PostgreSQL + PostGIS (Configured)',
      host: `${dbConfig.host}:${dbConfig.port}`,
      database: dbConfig.database,
      error: `Connection to PostgreSQL at ${dbConfig.host}:${dbConfig.port} failed: ${err.message}`,
    };
  }
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
    logger.info('PostgreSQL connection pool drained and closed.');
  }
}
