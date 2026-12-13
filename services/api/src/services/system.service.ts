import { config } from '../config/index.js';
import { dbRepository, DatabaseStatus } from '../repositories/db.repository.js';
import { aiClient, AIServiceHealth } from '../clients/ai.client.js';

export interface HealthResponse {
  status: 'healthy' | 'degraded';
  service: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessResponse {
  ready: boolean;
  status: 'ready' | 'not_ready';
  timestamp: string;
  dependencies: {
    database: DatabaseStatus;
    aiService: AIServiceHealth;
  };
}

export interface SystemInfoResponse {
  application: string;
  version: string;
  environment: string;
  apiVersion: string;
  runtime: {
    node: string;
    platform: string;
    arch: string;
  };
  capabilities: {
    incoisAdvisoryAdapter: boolean;
    satelliteOceanProcessing: boolean;
    vesselBehaviourIntelligence: boolean;
    imblGeofencing: boolean;
    offlineSync: boolean;
    smsFallbackOperational: boolean;
    aiOrchestrator: string;
  };
}

const startTime = Date.now();

export class SystemService {
  getHealth(): HealthResponse {
    return {
      status: 'healthy',
      service: 'aazhi-api-gateway',
      uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
      timestamp: new Date().toISOString(),
    };
  }

  async getReadiness(): Promise<ReadinessResponse> {
    const [dbStatus, aiStatus] = await Promise.all([
      dbRepository.checkHealth(),
      aiClient.checkHealth(),
    ]);

    // In local dev without docker, system is operational with fallback
    const isReady = dbStatus.connected || process.env.ALLOW_OFFLINE_DEV === 'true';

    return {
      ready: isReady,
      status: isReady ? 'ready' : 'not_ready',
      timestamp: new Date().toISOString(),
      dependencies: {
        database: dbStatus,
        aiService: aiStatus,
      },
    };
  }

  getSystemInfo(): SystemInfoResponse {
    return {
      application: 'AAZHI (ஆழி) — Marine Intelligence & Safety Platform',
      version: '1.0.0',
      environment: config.env,
      apiVersion: 'v1',
      runtime: {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
      },
      capabilities: {
        incoisAdvisoryAdapter: config.features.incoisAdapter,
        satelliteOceanProcessing: true,
        vesselBehaviourIntelligence: config.features.vesselIntelligence,
        imblGeofencing: config.features.imblGeofence,
        offlineSync: config.features.offlineSync,
        smsFallbackOperational: config.features.smsFallback, // False until provider credentials added
        aiOrchestrator: 'LangGraph (Python FastAPI Microservice)',
      },
    };
  }
}

export const systemService = new SystemService();
