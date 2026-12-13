export interface AppConfig {
  env: string;
  port: number;
  host: string;
  corsOrigin: string;
  aiServiceUrl: string;
  db: {
    host: string;
    port: number;
    name: string;
    user: string;
    ssl: boolean;
  };
  features: {
    incoisAdapter: boolean;
    vesselIntelligence: boolean;
    imblGeofence: boolean;
    smsFallback: boolean;
    offlineSync: boolean;
  };
  sms: {
    providerName: string;
    apiUrl: string;
    apiKey: string;
    webhookSecret: string;
    senderId: string;
  };
}

export const config: AppConfig = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.API_PORT || '5000', 10),
  host: process.env.API_HOST || '0.0.0.0',
  corsOrigin: process.env.API_CORS_ORIGIN || 'http://localhost:4200',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'aazhi_marine',
    user: process.env.DB_USER || 'aazhi_admin',
    ssl: process.env.DB_SSL === 'true',
  },
  features: {
    incoisAdapter: true,
    vesselIntelligence: true,
    imblGeofence: true,
    smsFallback: false, // Inactive until authorized gateway credentials provided
    offlineSync: true,
  },
  sms: {
    providerName: process.env.SMS_PROVIDER_NAME || 'none',
    apiUrl: process.env.SMS_GATEWAY_API_URL || '',
    apiKey: process.env.SMS_GATEWAY_API_KEY || '',
    webhookSecret: process.env.SMS_WEBHOOK_SECRET || '',
    senderId: process.env.SMS_SENDER_ID || 'AAZHI_GOV',
  },
};
