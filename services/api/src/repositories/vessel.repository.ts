import { logger } from '../observability/logger.js';

export interface VesselPositionRecord {
  vesselId: string;
  vesselIdMasked: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  sogKnots: number;
  cogDeg: number;
  headingDeg?: number;
  dataSource: string;
  qualityFlags?: Record<string, any>;
}

export interface VesselTrackRecord {
  segmentId: string;
  vesselIdMasked: string;
  positions: VesselPositionRecord[];
  startTime: string;
  endTime: string;
  durationMins: number;
  totalDistanceKm: number;
  avgSpeedKnots: number;
  maxSpeedKnots: number;
  dwellTimeMins: number;
  classification: 'FISHING_LIKE' | 'TRANSIT' | 'ANCHORED';
  dataQuality: {
    gapDetected: boolean;
    maxGapSeconds: number;
    staleWarning: boolean;
    observationCount: number;
  };
}

export interface VesselBehaviourEventRecord {
  eventId: string;
  vesselIdMasked: string;
  eventType: 'SLOW_DWELL_CLUSTER' | 'REPEATED_PASS_CORRIDOR' | 'TRANSIT_CHANNEL' | 'STATIONARY_ANCHORAGE';
  startTime: string;
  endTime: string;
  durationMins: number;
  centroidLat: number;
  centroidLon: number;
  geometry: Record<string, any>;
  detectionRule: string;
  evidenceStrength: 'HIGH' | 'MEDIUM' | 'LOW';
  supportingObservationsCount: int;
  dataQuality: Record<string, any>;
  source: string;
  interpretationCaveat: string;
}

export interface VesselDensityCellRecord {
  cellId: string;
  bounds: [number, number, number, number];
  centroid: { lat: number; lon: number };
  distinctVesselCount: number;
  observationCount: number;
  meanDwellTimeMins: number;
  predominantActivity: string;
  classificationUncertainty: number;
}

export class VesselRepository {
  private memoryPositions: VesselPositionRecord[] = [];
  private memoryTracks: VesselTrackRecord[] = [];
  private memoryEvents: VesselBehaviourEventRecord[] = [];

  constructor() {
    this.seedDefaultVesselData();
  }

  private seedDefaultVesselData(): void {
    const baseDate = new Date(Date.now() - 14400000); // 4h ago

    // Vessel 1: Slow-dwell pelagic pattern (Thoothukudi Offshore)
    const v1Masked = 'IND-TN-07-****';
    const v1Positions: VesselPositionRecord[] = [
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime()).toISOString(), latitude: 8.720, longitude: 78.410, sogKnots: 2.8, cogDeg: 110, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime() + 900000).toISOString(), latitude: 8.722, longitude: 78.414, sogKnots: 2.4, cogDeg: 135, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime() + 1800000).toISOString(), latitude: 8.725, longitude: 78.418, sogKnots: 2.1, cogDeg: 160, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime() + 2700000).toISOString(), latitude: 8.723, longitude: 78.421, sogKnots: 2.6, cogDeg: 220, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime() + 3600000).toISOString(), latitude: 8.719, longitude: 78.419, sogKnots: 2.3, cogDeg: 270, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime() + 4500000).toISOString(), latitude: 8.718, longitude: 78.415, sogKnots: 2.5, cogDeg: 310, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-07-8491', vesselIdMasked: v1Masked, timestamp: new Date(baseDate.getTime() + 5400000).toISOString(), latitude: 8.721, longitude: 78.411, sogKnots: 2.7, cogDeg: 45, dataSource: 'AIS_CLASS_B' }
    ];

    // Vessel 2: Transit channel (Palk Strait shipping channel)
    const v2Masked = 'IND-TN-04-****';
    const v2Positions: VesselPositionRecord[] = [
      { vesselId: 'IND-TN-04-1928', vesselIdMasked: v2Masked, timestamp: new Date(baseDate.getTime()).toISOString(), latitude: 9.200, longitude: 79.300, sogKnots: 8.5, cogDeg: 75, dataSource: 'AIS_CLASS_A' },
      { vesselId: 'IND-TN-04-1928', vesselIdMasked: v2Masked, timestamp: new Date(baseDate.getTime() + 1200000).toISOString(), latitude: 9.215, longitude: 79.350, sogKnots: 8.8, cogDeg: 74, dataSource: 'AIS_CLASS_A' },
      { vesselId: 'IND-TN-04-1928', vesselIdMasked: v2Masked, timestamp: new Date(baseDate.getTime() + 2400000).toISOString(), latitude: 9.230, longitude: 79.400, sogKnots: 8.6, cogDeg: 76, dataSource: 'AIS_CLASS_A' },
      { vesselId: 'IND-TN-04-1928', vesselIdMasked: v2Masked, timestamp: new Date(baseDate.getTime() + 3600000).toISOString(), latitude: 9.245, longitude: 79.450, sogKnots: 8.9, cogDeg: 75, dataSource: 'AIS_CLASS_A' },
      { vesselId: 'IND-TN-04-1928', vesselIdMasked: v2Masked, timestamp: new Date(baseDate.getTime() + 4800000).toISOString(), latitude: 9.260, longitude: 79.500, sogKnots: 8.7, cogDeg: 74, dataSource: 'AIS_CLASS_A' }
    ];

    // Vessel 3: Anchored / stationary harbor dwell (Mandapam Roadstead)
    const v3Masked = 'IND-TN-12-****';
    const v3Positions: VesselPositionRecord[] = [
      { vesselId: 'IND-TN-12-5502', vesselIdMasked: v3Masked, timestamp: new Date(baseDate.getTime()).toISOString(), latitude: 9.278, longitude: 79.122, sogKnots: 0.2, cogDeg: 10, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-12-5502', vesselIdMasked: v3Masked, timestamp: new Date(baseDate.getTime() + 1800000).toISOString(), latitude: 9.278, longitude: 79.123, sogKnots: 0.1, cogDeg: 15, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-12-5502', vesselIdMasked: v3Masked, timestamp: new Date(baseDate.getTime() + 3600000).toISOString(), latitude: 9.279, longitude: 79.122, sogKnots: 0.2, cogDeg: 5, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-12-5502', vesselIdMasked: v3Masked, timestamp: new Date(baseDate.getTime() + 5400000).toISOString(), latitude: 9.278, longitude: 79.122, sogKnots: 0.1, cogDeg: 350, dataSource: 'AIS_CLASS_B' },
      { vesselId: 'IND-TN-12-5502', vesselIdMasked: v3Masked, timestamp: new Date(baseDate.getTime() + 7200000).toISOString(), latitude: 9.278, longitude: 79.123, sogKnots: 0.2, cogDeg: 10, dataSource: 'AIS_CLASS_B' }
    ];

    this.memoryPositions.push(...v1Positions, ...v2Positions, ...v3Positions);

    this.memoryTracks = [
      {
        segmentId: 'seg-IND-TN-07-01',
        vesselIdMasked: v1Masked,
        positions: v1Positions,
        startTime: v1Positions[0].timestamp,
        endTime: v1Positions[v1Positions.length - 1].timestamp,
        durationMins: 90.0,
        totalDistanceKm: 6.8,
        avgSpeedKnots: 2.5,
        maxSpeedKnots: 2.8,
        dwellTimeMins: 90.0,
        classification: 'FISHING_LIKE',
        dataQuality: { gapDetected: false, maxGapSeconds: 900, staleWarning: false, observationCount: 7 }
      },
      {
        segmentId: 'seg-IND-TN-04-01',
        vesselIdMasked: v2Masked,
        positions: v2Positions,
        startTime: v2Positions[0].timestamp,
        endTime: v2Positions[v2Positions.length - 1].timestamp,
        durationMins: 80.0,
        totalDistanceKm: 23.4,
        avgSpeedKnots: 8.7,
        maxSpeedKnots: 8.9,
        dwellTimeMins: 15.0,
        classification: 'TRANSIT',
        dataQuality: { gapDetected: false, maxGapSeconds: 1200, staleWarning: false, observationCount: 5 }
      },
      {
        segmentId: 'seg-IND-TN-12-01',
        vesselIdMasked: v3Masked,
        positions: v3Positions,
        startTime: v3Positions[0].timestamp,
        endTime: v3Positions[v3Positions.length - 1].timestamp,
        durationMins: 120.0,
        totalDistanceKm: 0.3,
        avgSpeedKnots: 0.16,
        maxSpeedKnots: 0.2,
        dwellTimeMins: 120.0,
        classification: 'ANCHORED',
        dataQuality: { gapDetected: false, maxGapSeconds: 1800, staleWarning: false, observationCount: 5 }
      }
    ];

    this.memoryEvents = [
      {
        eventId: 'EVT-DWELL-IND-TN-07',
        vesselIdMasked: v1Masked,
        eventType: 'SLOW_DWELL_CLUSTER',
        startTime: v1Positions[0].timestamp,
        endTime: v1Positions[v1Positions.length - 1].timestamp,
        durationMins: 90.0,
        centroidLat: 8.721,
        centroidLon: 78.415,
        geometry: {
          type: 'LineString',
          coordinates: v1Positions.map(p => [p.longitude, p.latitude])
        },
        detectionRule: 'Average SOG in [0.5, 3.8] kts with dwell time >= 30 mins over restricted sector.',
        evidenceStrength: 'HIGH',
        supportingObservationsCount: 7,
        dataQuality: { gapCount: 0, observationCount: 7 },
        source: 'Coastal AIS Telemetry Analysis',
        interpretationCaveat: 'Scientific & Regulatory Notice: Vessel movement patterns, low speed, or prolonged dwell do NOT prove fish abundance, successful catch, or fishing activity.'
      },
      {
        eventId: 'EVT-TRANSIT-IND-TN-04',
        vesselIdMasked: v2Masked,
        eventType: 'TRANSIT_CHANNEL',
        startTime: v2Positions[0].timestamp,
        endTime: v2Positions[v2Positions.length - 1].timestamp,
        durationMins: 80.0,
        centroidLat: 9.230,
        centroidLon: 79.400,
        geometry: {
          type: 'LineString',
          coordinates: v2Positions.map(p => [p.longitude, p.latitude])
        },
        detectionRule: 'Average SOG >= 5.5 kts with steady traversal distance >= 5.0 km.',
        evidenceStrength: 'HIGH',
        supportingObservationsCount: 5,
        dataQuality: { gapCount: 0, observationCount: 5 },
        source: 'Coastal AIS Telemetry Analysis',
        interpretationCaveat: 'Scientific & Regulatory Notice: Vessel movement patterns do NOT indicate legal status or intent.'
      },
      {
        eventId: 'EVT-ANCHOR-IND-TN-12',
        vesselIdMasked: v3Masked,
        eventType: 'STATIONARY_ANCHORAGE',
        startTime: v3Positions[0].timestamp,
        endTime: v3Positions[v3Positions.length - 1].timestamp,
        durationMins: 120.0,
        centroidLat: 9.278,
        centroidLon: 79.122,
        geometry: {
          type: 'LineString',
          coordinates: v3Positions.map(p => [p.longitude, p.latitude])
        },
        detectionRule: 'Average SOG <= 0.5 kts maintained for duration >= 45 mins with compact radius.',
        evidenceStrength: 'HIGH',
        supportingObservationsCount: 5,
        dataQuality: { gapCount: 0, observationCount: 5 },
        source: 'Coastal AIS Telemetry Analysis',
        interpretationCaveat: 'Scientific & Regulatory Notice: Vessel movement patterns do NOT prove intent.'
      }
    ];
  }

  queryTracks(filters: {
    minLat?: number;
    maxLat?: number;
    minLon?: number;
    maxLon?: number;
    limit?: number;
    offset?: number;
  }): { tracks: VesselTrackRecord[]; total: number } {
    let list = this.memoryTracks;

    if (filters.minLat !== undefined) {
      list = list.filter(t => t.positions.some(p => p.latitude >= filters.minLat!));
    }
    if (filters.maxLat !== undefined) {
      list = list.filter(t => t.positions.some(p => p.latitude <= filters.maxLat!));
    }
    if (filters.minLon !== undefined) {
      list = list.filter(t => t.positions.some(p => p.longitude >= filters.minLon!));
    }
    if (filters.maxLon !== undefined) {
      list = list.filter(t => t.positions.some(p => p.longitude <= filters.maxLon!));
    }

    const total = list.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 50;

    return { tracks: list.slice(offset, offset + limit), total };
  }

  queryEvents(filters: {
    minLat?: number;
    maxLat?: number;
    minLon?: number;
    maxLon?: number;
    eventType?: string;
    limit?: number;
    offset?: number;
  }): { events: VesselBehaviourEventRecord[]; total: number } {
    let list = this.memoryEvents;

    if (filters.minLat !== undefined) {
      list = list.filter(e => e.centroidLat >= filters.minLat!);
    }
    if (filters.maxLat !== undefined) {
      list = list.filter(e => e.centroidLat <= filters.maxLat!);
    }
    if (filters.minLon !== undefined) {
      list = list.filter(e => e.centroidLon >= filters.minLon!);
    }
    if (filters.maxLon !== undefined) {
      list = list.filter(e => e.centroidLon <= filters.maxLon!);
    }
    if (filters.eventType && filters.eventType !== 'ALL') {
      list = list.filter(e => e.eventType === filters.eventType);
    }

    const total = list.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 50;

    return { events: list.slice(offset, offset + limit), total };
  }

  queryDensity(filters?: {
    minLat?: number;
    maxLat?: number;
    minLon?: number;
    maxLon?: number;
    cellSize?: number;
  }): VesselDensityCellRecord[] {
    const defaultCells: VesselDensityCellRecord[] = [
      {
        cellId: 'cell-tuticorin-shelf',
        bounds: [8.65, 78.35, 8.75, 78.45],
        centroid: { lat: 8.70, lon: 78.40 },
        distinctVesselCount: 3,
        observationCount: 18,
        meanDwellTimeMins: 145.0,
        predominantActivity: 'SLOW MOVEMENT / DWELL',
        classificationUncertainty: 0.12
      },
      {
        cellId: 'cell-palk-strait-channel',
        bounds: [9.20, 79.30, 9.30, 79.50],
        centroid: { lat: 9.25, lon: 79.40 },
        distinctVesselCount: 5,
        observationCount: 24,
        meanDwellTimeMins: 22.0,
        predominantActivity: 'TRANSIT CHANNEL',
        classificationUncertainty: 0.08
      },
      {
        cellId: 'cell-mandapam-roadstead',
        bounds: [9.25, 79.10, 9.30, 79.15],
        centroid: { lat: 9.275, lon: 79.125 },
        distinctVesselCount: 2,
        observationCount: 12,
        meanDwellTimeMins: 240.0,
        predominantActivity: 'ANCHORED / IDLE',
        classificationUncertainty: 0.15
      }
    ];

    if (!filters) return defaultCells;

    return defaultCells.filter((c) => {
      if (filters.minLat !== undefined && c.centroid.lat < filters.minLat) return false;
      if (filters.maxLat !== undefined && c.centroid.lat > filters.maxLat) return false;
      if (filters.minLon !== undefined && c.centroid.lon < filters.minLon) return false;
      if (filters.maxLon !== undefined && c.centroid.lon > filters.maxLon) return false;
      return true;
    });
  }

  async ingestPositions(positions: VesselPositionRecord[]): Promise<number> {
    // In-memory ingestion appends positions and links them to track segments
    for (const pos of positions) {
      const existingTrack = this.memoryTracks.find((t) => t.vesselId === pos.vesselId);
      if (existingTrack) {
        existingTrack.positions.push(pos);
        existingTrack.observationCount = existingTrack.positions.length;
        existingTrack.lastObserved = pos.timestamp;
      } else {
        const masked = `${pos.vesselId.slice(0, 5)}****`;
        this.memoryTracks.push({
          vesselId: pos.vesselId,
          vesselIdMasked: masked,
          trackSegmentId: `track-${pos.vesselId}-${Date.now()}`,
          firstObserved: pos.timestamp,
          lastObserved: pos.timestamp,
          observationCount: 1,
          minLat: pos.latitude,
          maxLat: pos.latitude,
          minLon: pos.longitude,
          maxLon: pos.longitude,
          kinematics: {
            totalDistanceKm: 0,
            averageSpeedKnots: pos.sog,
            maxSpeedKnots: pos.sog,
            meanHeadingDegrees: pos.heading || pos.cog,
            dwellTimeMins: 0,
            speedVariance: 0
          },
          positions: [pos],
          dataQuality: { gapCount: 0, observationCount: 1, qualityScore: 0.95 },
          provenance: 'DEMO'
        });
      }
    }
    return positions.length;
  }
}

export const vesselRepository = new VesselRepository();
