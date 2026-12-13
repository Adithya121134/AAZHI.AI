import { dbRepository } from './db.repository.js';
import { logger } from '../observability/logger.js';

export type AuditOutcome = 'SUCCESS' | 'FAILURE' | 'DENIED';

export interface AuditEventInput {
  actorId: string;
  eventType: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome: AuditOutcome;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  details?: Record<string, any>;
}

export interface AuditRecord extends AuditEventInput {
  id: string | number;
  createdAt: Date;
}

export interface AuditQueryFilter {
  actorId?: string;
  eventType?: string;
  outcome?: AuditOutcome;
  limit?: number;
  offset?: number;
}

export class AuditRepository {
  private memoryLogs: AuditRecord[] = [];

  private sanitizeDetails(details?: Record<string, any>): Record<string, any> {
    if (!details || typeof details !== 'object') return {};

    const sanitized: Record<string, any> = {};
    const sensitiveKeys = new Set([
      'password',
      'passwordhash',
      'token',
      'session',
      'cookie',
      'secret',
      'authorization',
      'apikey',
    ]);

    for (const [key, value] of Object.entries(details)) {
      const lower = key.toLowerCase();
      if (sensitiveKeys.has(lower)) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeDetails(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  async record(input: AuditEventInput): Promise<AuditRecord> {
    const now = new Date();
    const sanitizedDetails = this.sanitizeDetails(input.details);

    const record: AuditRecord = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      ...input,
      details: sanitizedDetails,
      createdAt: now,
    };

    if (dbRepository.getIsConnected()) {
      try {
        const rows = await dbRepository.query<any>(
          `INSERT INTO audit_events (actor_id, action, resource_type, resource_id, ip_address, user_agent, request_id, outcome, event_type, details, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           RETURNING id, created_at AS "createdAt"`,
          [
            record.actorId,
            record.action,
            record.resourceType,
            record.resourceId || null,
            record.ipAddress || null,
            record.userAgent || null,
            record.requestId || null,
            record.outcome,
            record.eventType,
            JSON.stringify(sanitizedDetails),
            now,
          ]
        );
        if (rows[0]) {
          record.id = rows[0].id;
          record.createdAt = rows[0].createdAt;
        }
      } catch (err: any) {
        logger.warn('Database audit insert failed, buffered in memory', { error: err.message });
      }
    }

    this.memoryLogs.unshift(record);
    // Keep max 1000 in memory buffer
    if (this.memoryLogs.length > 1000) {
      this.memoryLogs.pop();
    }

    return record;
  }

  async query(filter: AuditQueryFilter = {}): Promise<{ logs: AuditRecord[]; total: number }> {
    const limit = Math.min(Math.max(filter.limit || 50, 1), 100);
    const offset = Math.max(filter.offset || 0, 0);

    if (dbRepository.getIsConnected()) {
      try {
        const conditions: string[] = [];
        const params: any[] = [];
        let pIdx = 1;

        if (filter.actorId) {
          conditions.push(`actor_id = $${pIdx++}`);
          params.push(filter.actorId);
        }
        if (filter.eventType) {
          conditions.push(`event_type = $${pIdx++}`);
          params.push(filter.eventType);
        }
        if (filter.outcome) {
          conditions.push(`outcome = $${pIdx++}`);
          params.push(filter.outcome);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const countRes = await dbRepository.query<any>(
          `SELECT COUNT(*) AS total FROM audit_events ${whereClause}`,
          params
        );
        const total = parseInt(countRes[0]?.total || '0', 10);

        params.push(limit, offset);
        const querySql = `
          SELECT id, actor_id AS "actorId", action, resource_type AS "resourceType",
                 resource_id AS "resourceId", ip_address AS "ipAddress", user_agent AS "userAgent",
                 request_id AS "requestId", outcome, event_type AS "eventType",
                 details, created_at AS "createdAt"
          FROM audit_events
          ${whereClause}
          ORDER BY created_at DESC
          LIMIT $${pIdx++} OFFSET $${pIdx++}
        `;

        const rows = await dbRepository.query<AuditRecord>(querySql, params);
        return { logs: rows, total };
      } catch {
        // Fallback to memory
      }
    }

    let filtered = this.memoryLogs;
    if (filter.actorId) {
      filtered = filtered.filter(l => l.actorId === filter.actorId);
    }
    if (filter.eventType) {
      filtered = filtered.filter(l => l.eventType === filter.eventType);
    }
    if (filter.outcome) {
      filtered = filtered.filter(l => l.outcome === filter.outcome);
    }

    const total = filtered.length;
    const logs = filtered.slice(offset, offset + limit);
    return { logs, total };
  }
}

export const auditRepository = new AuditRepository();
