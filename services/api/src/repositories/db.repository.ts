import { checkDatabaseConnection, query as poolQuery, getDatabaseConfig } from '../db/pool.js';
import { logger } from '../observability/logger.js';

export interface DatabaseStatus {
  connected: boolean;
  engine: string;
  host: string;
  database: string;
  latencyMs?: number;
  error?: string;
  offlineModeAllowed?: boolean;
}

export class DatabaseRepository {
  private isConnected = false;

  async checkHealth(): Promise<DatabaseStatus> {
    const status = await checkDatabaseConnection();
    this.isConnected = status.connected;

    // Check if offline development mode is permitted
    const offlineAllowed = process.env.ALLOW_OFFLINE_DEV === 'true' || process.env.NODE_ENV === 'test';

    return {
      ...status,
      offlineModeAllowed: offlineAllowed,
    };
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    const res = await poolQuery(sql, params);
    return res.rows as T[];
  }

  getIsConnected(): boolean {
    return this.isConnected;
  }
}

export const dbRepository = new DatabaseRepository();
