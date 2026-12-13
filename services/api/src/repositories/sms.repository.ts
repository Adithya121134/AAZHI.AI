import { logger } from '../observability/logger.js';

export type SmsDirection = 'INBOUND' | 'OUTBOUND';
export type SmsStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'UNKNOWN' | 'NOT_CONFIGURED';
export type SmsCommand = 'HELP' | 'STATUS' | 'DISTRESS' | 'UNKNOWN';

export interface SmsMessageRecord {
  id: string;
  provider_id?: string;
  direction: SmsDirection;
  sender: string;
  sender_masked: string;
  recipient: string;
  recipient_masked: string;
  message_body: string;
  command?: SmsCommand | null;
  status: SmsStatus;
  provider_delivery_status?: string;
  retry_count: number;
  incident_id?: string;
  error_message?: string;
  idempotency_key?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateSmsRecordInput {
  provider_id?: string;
  direction: SmsDirection;
  sender: string;
  recipient: string;
  message_body: string;
  command?: SmsCommand | null;
  status?: SmsStatus;
  incident_id?: string;
  error_message?: string;
  idempotency_key?: string;
  retry_count?: number;
}

export interface SmsFilterQuery {
  direction?: SmsDirection;
  status?: SmsStatus;
  incident_id?: string;
  limit?: number;
  offset?: number;
}

export class SmsRepository {
  private messages: Map<string, SmsMessageRecord> = new Map();
  private idempotencyCache: Map<string, { smsId: string; expiresAt: number }> = new Map();
  private replayProtectionCache: Map<string, number> = new Map();
  private smsSequence = 100;

  constructor() {
    this.seedDefaultRecords();
  }

  public normalizePhone(phone: string): string {
    if (!phone) return 'UNKNOWN';
    // Remove all whitespace, dashes, parens
    let cleaned = phone.replace(/[\s\-\(\)]/g, '');
    if (!cleaned.startsWith('+')) {
      if (cleaned.length === 10) {
        cleaned = `+91${cleaned}`;
      } else {
        cleaned = `+${cleaned}`;
      }
    }
    return cleaned;
  }

  public maskPhone(phone: string): string {
    if (!phone || phone === 'UNKNOWN') return 'UNKNOWN';
    const cleaned = this.normalizePhone(phone);
    if (cleaned.length <= 4) return '***';
    const lastFour = cleaned.slice(-4);
    return `+91-XXXXX-${lastFour}`;
  }

  public isEventDuplicate(eventId: string): boolean {
    if (!eventId) return false;
    const expiresAt = this.replayProtectionCache.get(eventId);
    if (expiresAt && expiresAt > Date.now()) {
      return true;
    }
    return false;
  }

  public recordProcessedEvent(eventId: string, ttlMs = 10 * 60 * 1000): void {
    if (!eventId) return;
    this.replayProtectionCache.set(eventId, Date.now() + ttlMs);
  }

  private seedDefaultRecords(): void {
    const now = Date.now();
    const sms1: SmsMessageRecord = {
      id: 'SMS-20261020-001',
      provider_id: undefined,
      direction: 'OUTBOUND',
      sender: 'AAZHI_GOV',
      sender_masked: 'AAZHI_GOV',
      recipient: '+919842109876',
      recipient_masked: '+91-XXXXX-9876',
      message_body: 'AAZHI INCIDENT UPDATE: INC-20261020-001 status changed to RESPONDING. Interceptor IC-114 dispatched.',
      command: null,
      status: 'NOT_CONFIGURED',
      provider_delivery_status: 'UNAVAILABLE',
      retry_count: 0,
      incident_id: 'INC-20261020-001',
      error_message: 'SMS provider is NOT_CONFIGURED. External telecom transmission unavailable in local environment.',
      created_at: new Date(now - 1800000).toISOString(),
      updated_at: new Date(now - 1800000).toISOString(),
    };

    const sms2: SmsMessageRecord = {
      id: 'SMS-20261020-002',
      provider_id: 'GW-EVT-99881',
      direction: 'INBOUND',
      sender: '+919443312345',
      sender_masked: '+91-XXXXX-2345',
      recipient: 'AAZHI_GOV',
      recipient_masked: 'AAZHI_GOV',
      message_body: 'DISTRESS Crew member severe chest trauma winch failure off Palk Bay',
      command: 'DISTRESS',
      status: 'DELIVERED',
      provider_delivery_status: 'RECEIVED_AT_GATEWAY',
      retry_count: 0,
      incident_id: 'INC-20261020-002',
      created_at: new Date(now - 900000).toISOString(),
      updated_at: new Date(now - 900000).toISOString(),
    };

    this.messages.set(sms1.id, sms1);
    this.messages.set(sms2.id, sms2);
  }

  async create(input: CreateSmsRecordInput): Promise<{ message: SmsMessageRecord; isDuplicate: boolean }> {
    // 1. Idempotency Check for outbound messages
    if (input.idempotency_key) {
      const cached = this.idempotencyCache.get(input.idempotency_key);
      if (cached && cached.expiresAt > Date.now()) {
        const existing = this.messages.get(cached.smsId);
        if (existing) {
          logger.info(`[SmsRepository] Idempotent request resolved to existing SMS record ${existing.id}`);
          return { message: existing, isDuplicate: true };
        }
      }
    }

    const timestamp = new Date().toISOString();
    this.smsSequence += 1;
    const dateStr = timestamp.slice(0, 10).replace(/-/g, '');
    const seqStr = String(this.smsSequence).padStart(3, '0');
    const id = `SMS-${dateStr}-${seqStr}`;

    const normalizedSender = input.direction === 'INBOUND' ? this.normalizePhone(input.sender) : input.sender;
    const normalizedRecipient = input.direction === 'OUTBOUND' ? this.normalizePhone(input.recipient) : input.recipient;

    const record: SmsMessageRecord = {
      id,
      provider_id: input.provider_id,
      direction: input.direction,
      sender: normalizedSender,
      sender_masked: input.direction === 'INBOUND' ? this.maskPhone(normalizedSender) : normalizedSender,
      recipient: normalizedRecipient,
      recipient_masked: input.direction === 'OUTBOUND' ? this.maskPhone(normalizedRecipient) : normalizedRecipient,
      message_body: input.message_body,
      command: input.command || null,
      status: input.status || (input.direction === 'INBOUND' ? 'DELIVERED' : 'QUEUED'),
      provider_delivery_status: input.status === 'NOT_CONFIGURED' ? 'UNAVAILABLE' : undefined,
      retry_count: input.retry_count || 0,
      incident_id: input.incident_id,
      error_message: input.error_message,
      idempotency_key: input.idempotency_key,
      created_at: timestamp,
      updated_at: timestamp,
    };

    this.messages.set(id, record);

    if (input.idempotency_key) {
      this.idempotencyCache.set(input.idempotency_key, {
        smsId: id,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });
    }

    return { message: record, isDuplicate: false };
  }

  async findById(id: string): Promise<SmsMessageRecord | null> {
    return this.messages.get(id) || null;
  }

  async findByIncidentId(incidentId: string): Promise<SmsMessageRecord[]> {
    const results: SmsMessageRecord[] = [];
    for (const msg of this.messages.values()) {
      if (msg.incident_id === incidentId) {
        results.push(msg);
      }
    }
    return results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async updateStatus(
    id: string,
    status: SmsStatus,
    providerId?: string,
    errorMessage?: string,
    retryCountIncrement = 0
  ): Promise<SmsMessageRecord | null> {
    const record = this.messages.get(id);
    if (!record) return null;

    record.status = status;
    if (providerId) record.provider_id = providerId;
    if (errorMessage !== undefined) record.error_message = errorMessage;
    if (retryCountIncrement > 0) record.retry_count += retryCountIncrement;
    record.updated_at = new Date().toISOString();

    this.messages.set(id, record);
    return record;
  }

  async findAll(filter: SmsFilterQuery = {}): Promise<{ messages: SmsMessageRecord[]; total: number }> {
    let list = Array.from(this.messages.values());

    if (filter.direction) {
      list = list.filter((m) => m.direction === filter.direction);
    }
    if (filter.status) {
      list = list.filter((m) => m.status === filter.status);
    }
    if (filter.incident_id) {
      list = list.filter((m) => m.incident_id === filter.incident_id);
    }

    // Sort newest first
    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const total = list.length;
    const offset = filter.offset || 0;
    const limit = filter.limit || 20;
    const paginated = list.slice(offset, offset + limit);

    return { messages: paginated, total };
  }

  clearForTesting(): void {
    this.messages.clear();
    this.idempotencyCache.clear();
    this.replayProtectionCache.clear();
    this.seedDefaultRecords();
  }
}

export const smsRepository = new SmsRepository();
