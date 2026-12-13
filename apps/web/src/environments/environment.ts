export const environment = {
  production: false,
  apiGatewayUrl: 'http://localhost:5000',
  aiServiceUrl: 'http://localhost:8000',
  defaultLanguage: 'ta', // Default Tamil for Tamil Nadu fishermen
  featureFlags: {
    satelliteLayers: true,
    pfzIntelligence: true,
    vesselBehaviour: true,
    imblGeofencing: true,
    offlineCache: true,
    smsGateway: false,
  }
};
