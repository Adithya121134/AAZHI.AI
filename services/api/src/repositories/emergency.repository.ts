import { logger } from '../observability/logger.js';
import { dbRepository } from './db.repository.js';

export type IncidentType =
  | 'VESSEL_CAPSIZED'
  | 'ENGINE_FAILURE'
  | 'MEDICAL_EMERGENCY'
  | 'MAN_OVERBOARD'
  | 'COLLISION'
  | 'PIRACY_SECURITY'
  | 'FIRE_EXPLOSION'
  | 'OTHER';

export type IncidentSeverity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';

export type IncidentStatus = 'REPORTED' | 'ACKNOWLEDGED' | 'RESPONDING' | 'RESOLVED' | 'CANCELLED';

export interface StatusHistoryEntry {
  status: IncidentStatus;
  changed_at: string;
  changed_by: string;
  role: string;
  notes?: string;
}

export interface DispatchMetadata {
  sms_gateway: string;
  external_coastguard_relay: string;
  dispatch_notice: string;
}

export interface DistressIncidentRecord {
  id: string;
  incident_type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  latitude: number | null;
  longitude: number | null;
  is_location_unknown: boolean;
  location_description: string;
  description: string;
  reported_at: string;
  reporter_id: string;
  reporter_role: string;
  reporter_contact: string;
  reporter_masked: string;
  people_affected: number;
  communication_method: string;
  status_history: StatusHistoryEntry[];
  idempotency_key?: string;
  dispatch_metadata: DispatchMetadata;
  created_at: string;
  updated_at: string;
}

export interface CreateIncidentInput {
  incident_type: IncidentType;
  severity: IncidentSeverity;
  latitude?: number | null;
  longitude?: number | null;
  is_location_unknown?: boolean;
  location_description?: string;
  description: string;
  reporter_id: string;
  reporter_role: string;
  reporter_contact: string;
  people_affected?: number;
  communication_method?: string;
  idempotency_key?: string;
}

export interface IncidentFilterQuery {
  status?: IncidentStatus;
  severity?: IncidentSeverity;
  incident_type?: IncidentType;
  reporter_id?: string;
  limit?: number;
  offset?: number;
}

export const VALID_STATUS_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  REPORTED: ['ACKNOWLEDGED', 'RESPONDING', 'CANCELLED'],
  ACKNOWLEDGED: ['RESPONDING', 'RESOLVED', 'CANCELLED'],
  RESPONDING: ['RESOLVED', 'CANCELLED'],
  RESOLVED: [],
  CANCELLED: []
};

export class EmergencyRepository {
  private incidents: Map<string, DistressIncidentRecord> = new Map();
  private idempotencyCache: Map<string, { incidentId: string; expiresAt: number }> = new Map();
  private incidentSequence = 100;

  constructor() {
    this.seedDefaultIncidents();
  }

  private maskContact(contact: string): string {
    if (!contact) return 'UNKNOWN';
    if (contact.length <= 4) return '***';
    const lastFour = contact.slice(-4);
    return `+91-XXXXX-${lastFour}`;
  }

  private seedDefaultIncidents(): void {
    const now = Date.now();
    const inc1: DistressIncidentRecord = {
      id: 'INC-20261020-001',
      incident_type: 'ENGINE_FAILURE',
      severity: 'HIGH',
      status: 'RESPONDING',
      latitude: 9.18,
      longitude: 79.22,
      is_location_unknown: false,
      location_description: '6 NM South-East of Pamban Light',
      description: 'Single-engine inboard trawler lost propulsion; drifting north toward shipping fairway.',
      reported_at: new Date(now - 3600000).toISOString(),
      reporter_id: 'user_fish_01',
      reporter_role: 'FISHERMAN',
      reporter_contact: '+91-9842109876',
      reporter_masked: '+91-XXXXX-9876',
      people_affected: 4,
      communication_method: 'VHF_RADIO',
      status_history: [
        {
          status: 'REPORTED',
          changed_at: new Date(now - 3600000).toISOString(),
          changed_by: 'user_fish_01',
          role: 'FISHERMAN',
          notes: 'Emergency distress declared via VHF Marine Channel 16.'
        },
        {
          status: 'ACKNOWLEDGED',
          changed_at: new Date(now - 3000000).toISOString(),
          changed_by: 'officer_cg_09',
          role: 'AUTHORITY',
          notes: 'Coast Guard District HQ (Mandapam) logged distress signal.'
        },
        {
          status: 'RESPONDING',
          changed_at: new Date(now - 1800000).toISOString(),
          changed_by: 'officer_cg_09',
          role: 'AUTHORITY',
          notes: 'Inter-ceptor craft IC-114 dispatched from Mandapam jetty.'
        }
      ],
      dispatch_metadata: {
        sms_gateway: 'NOT_CONFIGURED',
        external_coastguard_relay: 'NOT_CONFIGURED',
        dispatch_notice: 'External SMS gateway is NOT_CONFIGURED. Local incident dispatch registry active.'
      },
      created_at: new Date(now - 3600000).toISOString(),
      updated_at: new Date(now - 1800000).toISOString()
    };

    const inc2: DistressIncidentRecord = {
      id: 'INC-20261020-002',
      incident_type: 'MEDICAL_EMERGENCY',
      severity: 'CRITICAL',
      status: 'REPORTED',
      latitude: null,
      longitude: null,
      is_location_unknown: true,
      location_description: 'Palk Bay offshore fishing grounds (approx. 12 NM North of Rameswaram, GPS malfunction)',
      description: 'Crew member sustained severe chest trauma from winch tackle failure; immediate medical evacuation needed.',
      reported_at: new Date(now - 900000).toISOString(),
      reporter_id: 'user_fish_02',
      reporter_role: 'FISHERMAN',
      reporter_contact: '+91-9443312345',
      reporter_masked: '+91-XXXXX-2345',
      people_affected: 1,
      communication_method: 'CELLULAR_SMS',
      status_history: [
        {
          status: 'REPORTED',
          changed_at: new Date(now - 900000).toISOString(),
          changed_by: 'user_fish_02',
          role: 'FISHERMAN',
          notes: 'GPS offline. Location estimated by acoustic dead-reckoning.'
        }
      ],
      dispatch_metadata: {
        sms_gateway: 'NOT_CONFIGURED',
        external_coastguard_relay: 'NOT_CONFIGURED',
        dispatch_notice: 'External SMS gateway is NOT_CONFIGURED. Local incident dispatch registry active.'
      },
      created_at: new Date(now - 900000).toISOString(),
      updated_at: new Date(now - 900000).toISOString()
    };

    this.incidents.set(inc1.id, inc1);
    this.incidents.set(inc2.id, inc2);
  }

  async create(input: CreateIncidentInput): Promise<{ incident: DistressIncidentRecord; isDuplicate: boolean }> {
    // 1. Idempotency Check
    if (input.idempotency_key) {
      const cached = this.idempotencyCache.get(input.idempotency_key);
      if (cached && cached.expiresAt > Date.now()) {
        const existing = this.incidents.get(cached.incidentId);
        if (existing) {
          logger.info(`[EmergencyRepository] Idempotent request resolved to existing incident ${existing.id}`);
          return { incident: existing, isDuplicate: true };
        }
      }
    }

    // 2. Authoritative server timestamp (never trust client time)
    const serverTimestamp = new Date().toISOString();
    this.incidentSequence += 1;
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const id = `INC-${dateStr}-${String(this.incidentSequence).padStart(3, '0')}`;

    // 3. Location handling
    const isUnknown = input.is_location_unknown === true || input.latitude === null || input.latitude === undefined || input.longitude === null || input.longitude === undefined;
    const lat = isUnknown ? null : Number(input.latitude);
    const lon = isUnknown ? null : Number(input.longitude);

    const initialHistoryEntry: StatusHistoryEntry = {
      status: 'REPORTED',
      changed_at: serverTimestamp,
      changed_by: input.reporter_id,
      role: input.reporter_role,
      notes: input.description.slice(0, 100)
    };

    const record: DistressIncidentRecord = {
      id,
      incident_type: input.incident_type,
      severity: input.severity,
      status: 'REPORTED',
      latitude: lat,
      longitude: lon,
      is_location_unknown: isUnknown,
      location_description: input.location_description || (isUnknown ? 'Location Unknown / Unreported' : `${lat?.toFixed(4)}°N, ${lon?.toFixed(4)}°E`),
      description: input.description,
      reported_at: serverTimestamp,
      reporter_id: input.reporter_id,
      reporter_role: input.reporter_role,
      reporter_contact: input.reporter_contact,
      reporter_masked: this.maskContact(input.reporter_contact),
      people_affected: input.people_affected || 1,
      communication_method: input.communication_method || 'PORTAL_REPORT',
      status_history: [initialHistoryEntry],
      idempotency_key: input.idempotency_key,
      dispatch_metadata: {
        sms_gateway: 'NOT_CONFIGURED',
        external_coastguard_relay: 'NOT_CONFIGURED',
        dispatch_notice: 'External dispatch gateways (SMS/Radio) are NOT_CONFIGURED. Incident persisted to local dispatch database.'
      },
      created_at: serverTimestamp,
      updated_at: serverTimestamp
    };

    this.incidents.set(id, record);

    if (input.idempotency_key) {
      this.idempotencyCache.set(input.idempotency_key, {
        incidentId: id,
        expiresAt: Date.now() + 600000 // 10 minutes
      });
    }

    logger.info(`[EmergencyRepository] Distress incident created: ${id} (${record.incident_type}, ${record.severity})`);
    return { incident: record, isDuplicate: false };
  }

  async findById(id: string): Promise<DistressIncidentRecord | null> {
    const inc = this.incidents.get(id);
    return inc ? { ...inc } : null;
  }

  async query(filter: IncidentFilterQuery = {}): Promise<{ incidents: DistressIncidentRecord[]; total: number }> {
    let list = Array.from(this.incidents.values());

    if (filter.status) {
      list = list.filter(i => i.status === filter.status);
    }
    if (filter.severity) {
      list = list.filter(i => i.severity === filter.severity);
    }
    if (filter.incident_type) {
      list = list.filter(i => i.incident_type === filter.incident_type);
    }
    if (filter.reporter_id) {
      list = list.filter(i => i.reporter_id === filter.reporter_id);
    }

    // Sort newest first
    list.sort((a, b) => new Date(b.reported_at).getTime() - new Date(a.reported_at).getTime());

    const total = list.length;
    const offset = Math.max(0, filter.offset || 0);
    const limit = Math.min(100, Math.max(1, filter.limit || 50));
    const paged = list.slice(offset, offset + limit);

    return { incidents: paged, total };
  }

  async updateStatus(
    id: string,
    newStatus: IncidentStatus,
    changedBy: string,
    role: string,
    notes?: string
  ): Promise<{ success: boolean; incident?: DistressIncidentRecord; error?: string }> {
    const incident = this.incidents.get(id);
    if (!incident) {
      return { success: false, error: `Incident ${id} not found.` };
    }

    // 1. Terminal State Check
    if (incident.status === 'RESOLVED' || incident.status === 'CANCELLED') {
      return {
        success: false,
        error: `Cannot transition from terminal state ${incident.status}.`
      };
    }

    // 2. Validate Allowed Transition
    const allowed = VALID_STATUS_TRANSITIONS[incident.status];
    if (!allowed.includes(newStatus)) {
      return {
        success: false,
        error: `Invalid transition from ${incident.status} to ${newStatus}. Allowed transitions: [${allowed.join(', ')}].`
      };
    }

    // 3. Authorization constraints for status transition
    const isOwner = incident.reporter_id === changedBy;
    const isAuthority = role === 'AUTHORITY' || role === 'ADMIN';

    if (newStatus === 'CANCELLED') {
      if (!isOwner && !isAuthority) {
        return { success: false, error: 'Only the incident reporter or authorized maritime authority can cancel an incident.' };
      }
      if (!notes || notes.trim().length === 0) {
        return { success: false, error: 'Cancellation requires recorded reason/notes.' };
      }
    } else {
      // Transitioning to ACKNOWLEDGED, RESPONDING, RESOLVED requires AUTHORITY or ADMIN
      if (!isAuthority) {
        return { success: false, error: `Only maritime authorities (AUTHORITY / ADMIN) can update incident status to ${newStatus}.` };
      }
    }

    // 4. Update status and append to history (preserving complete history)
    const timestamp = new Date().toISOString();
    incident.status = newStatus;
    incident.updated_at = timestamp;
    incident.status_history.push({
      status: newStatus,
      changed_at: timestamp,
      changed_by: changedBy,
      role,
      notes: notes || `Status transitioned to ${newStatus}`
    });

    logger.info(`[EmergencyRepository] Incident ${id} transitioned to ${newStatus} by ${changedBy} (${role})`);
    return { success: true, incident: { ...incident } };
  }

  async getStatusHistory(id: string): Promise<StatusHistoryEntry[] | null> {
    const incident = this.incidents.get(id);
    return incident ? [...incident.status_history] : null;
  }
}

export const emergencyRepository = new EmergencyRepository();
