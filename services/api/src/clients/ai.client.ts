import { config } from '../config/index.js';
import { logger } from '../observability/logger.js';

export interface AIServiceHealth {
  connected: boolean;
  url: string;
  version?: string;
  status?: string;
  error?: string;
}

export interface GeofenceCalculationResult {
  distanceKm: number;
  nearestBoundaryPoint: [number, number];
  isInsideWarningBuffer: boolean;
  isInsideDangerZone: boolean;
  zoneStatus: 'SAFE' | 'WARNING' | 'DANGER';
  warningBufferThresholdKm: number;
  dangerZoneThresholdKm: number;
  authoritativeCitations: string[];
}

export class AIClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = config.aiServiceUrl;
  }

  async checkHealth(): Promise<AIServiceHealth> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(2000),
      });

      if (response.ok) {
        const body: any = await response.json();
        return {
          connected: true,
          url: this.baseUrl,
          version: body.version || '1.0.0',
          status: body.status || 'healthy',
        };
      }

      return {
        connected: false,
        url: this.baseUrl,
        error: `AI Service responded with HTTP ${response.status}`,
      };
    } catch (err: any) {
      return {
        connected: false,
        url: this.baseUrl,
        error: `AI Service unreachable at ${this.baseUrl}: ${err.message}`,
      };
    }
  }

  async getSystemInfo(requestId?: string): Promise<Record<string, any> | null> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/system/info`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service system info retrieval failed', { error: err.message, requestId });
      return null;
    }
  }

  async getMarineObservations(query: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const url = new URL(`${this.baseUrl}/api/v1/marine/observations`);
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      }

      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getMarineObservations failed', { error: err.message, requestId });
      return null;
    }
  }

  async getMarineProviders(requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/providers`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getMarineProviders failed', { error: err.message, requestId });
      return null;
    }
  }

  async triggerMarineIngestion(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/ingest`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service triggerMarineIngestion failed', { error: err.message, requestId });
      return null;
    }
  }

  async getIngestionStatus(limit = 10, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/ingest/status?limit=${limit}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getIngestionStatus failed', { error: err.message, requestId });
      return null;
    }
  }

  async getPFZCandidates(query: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const url = new URL(`${this.baseUrl}/api/v1/marine/pfz/candidates`);
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      }

      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getPFZCandidates failed', { error: err.message, requestId });
      return null;
    }
  }

  async getPFZCandidateDetail(candidateId: string, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/pfz/candidates/${encodeURIComponent(candidateId)}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getPFZCandidateDetail failed', { error: err.message, candidateId, requestId });
      return null;
    }
  }

  async getPFZStatus(requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/pfz/status`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getPFZStatus failed', { error: err.message, requestId });
      return null;
    }
  }

  // --- Vessel Behaviour Intelligence Methods (Phase 7) ---

  async getVesselTracks(params: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const query = new URLSearchParams();
      const minLat = params.min_lat ?? params.minLat;
      const maxLat = params.max_lat ?? params.maxLat;
      const minLon = params.min_lon ?? params.minLon;
      const maxLon = params.max_lon ?? params.maxLon;
      const vesselId = params.vessel_id ?? params.vesselId;
      const fromTime = params.from_time ?? params.fromTime;
      const toTime = params.to_time ?? params.toTime;

      if (minLat !== undefined) query.set('min_lat', String(minLat));
      if (maxLat !== undefined) query.set('max_lat', String(maxLat));
      if (minLon !== undefined) query.set('min_lon', String(minLon));
      if (maxLon !== undefined) query.set('max_lon', String(maxLon));
      if (vesselId) query.set('vessel_id', vesselId);
      if (fromTime) query.set('from_time', fromTime);
      if (toTime) query.set('to_time', toTime);
      if (params.limit) query.set('limit', String(params.limit));
      if (params.offset) query.set('offset', String(params.offset));

      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/vessels/tracks?${query.toString()}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getVesselTracks failed', { error: err.message, requestId });
      return null;
    }
  }

  async getVesselEvents(params: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const query = new URLSearchParams();
      const minLat = params.min_lat ?? params.minLat;
      const maxLat = params.max_lat ?? params.maxLat;
      const minLon = params.min_lon ?? params.minLon;
      const maxLon = params.max_lon ?? params.maxLon;
      const eventType = params.event_type ?? params.eventType;

      if (minLat !== undefined) query.set('min_lat', String(minLat));
      if (maxLat !== undefined) query.set('max_lat', String(maxLat));
      if (minLon !== undefined) query.set('min_lon', String(minLon));
      if (maxLon !== undefined) query.set('max_lon', String(maxLon));
      if (eventType) query.set('event_type', eventType);
      if (params.limit) query.set('limit', String(params.limit));
      if (params.offset) query.set('offset', String(params.offset));

      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/vessels/events?${query.toString()}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getVesselEvents failed', { error: err.message, requestId });
      return null;
    }
  }

  async getVesselDensity(params: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const query = new URLSearchParams();
      const minLat = params.min_lat ?? params.minLat;
      const maxLat = params.max_lat ?? params.maxLat;
      const minLon = params.min_lon ?? params.minLon;
      const maxLon = params.max_lon ?? params.maxLon;
      const cellSize = params.cell_size ?? params.cellSize;

      if (minLat !== undefined) query.set('min_lat', String(minLat));
      if (maxLat !== undefined) query.set('max_lat', String(maxLat));
      if (minLon !== undefined) query.set('min_lon', String(minLon));
      if (maxLon !== undefined) query.set('max_lon', String(maxLon));
      if (cellSize !== undefined) query.set('cell_size', String(cellSize));

      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/vessels/density?${query.toString()}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getVesselDensity failed', { error: err.message, requestId });
      return null;
    }
  }

  async getVesselStatus(requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/vessels/status`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getVesselStatus failed', { error: err.message, requestId });
      return null;
    }
  }

  async ingestVesselPositions(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/vessels/positions/ingest`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service ingestVesselPositions failed', { error: err.message, requestId });
      return null;
    }
  }

  async getMLModels(requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/ml/models`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getMLModels failed', { error: err.message, requestId });
      return null;
    }
  }

  async getMLModelById(modelId: string, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/ml/models/${encodeURIComponent(modelId)}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getMLModelById failed', { error: err.message, requestId });
      return null;
    }
  }

  async predictSuitability(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/ml/suitability/predict`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service predictSuitability failed', { error: err.message, requestId });
      return null;
    }
  }

  async classifyTrajectory(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/ml/trajectories/classify`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service classifyTrajectory failed', { error: err.message, requestId });
      return null;
    }
  }

  async runSpatialCV(payload?: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/ml/validation/spatial-cv`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload || {}),
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service runSpatialCV failed', { error: err.message, requestId });
      return null;
    }
  }

  async getAgentStatus(requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/agents/status`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getAgentStatus failed', { error: err.message, requestId });
      return null;
    }
  }

  async executeAgentWorkflow(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/agents/execute`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000),
      });

      if (response.ok) {
        return await response.json();
      }
      const errBody: any = await response.json().catch(() => null);
      return errBody || null;
    } catch (err: any) {
      logger.warn('AI Service executeAgentWorkflow failed', { error: err.message, requestId });
      return null;
    }
  }

  async getAgentTrace(traceId: string, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/agents/traces/${encodeURIComponent(traceId)}`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service getAgentTrace failed', { error: err.message, requestId });
      return null;
    }
  }

  async assessMarineRisk(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/risk/assess`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service assessMarineRisk failed', { error: err.message, requestId });
      return null;
    }
  }

  async checkGeofence(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/geofence/check`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service checkGeofence failed', { error: err.message, requestId });
      return null;
    }
  }

  async planRoutes(payload: Record<string, any>, requestId?: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (requestId) headers['x-request-id'] = requestId;

      const response = await fetch(`${this.baseUrl}/api/v1/marine/routes/plan`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });

      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (err: any) {
      logger.warn('AI Service planRoutes failed', { error: err.message, requestId });
      return null;
    }
  }
}

export const aiClient = new AIClient();
