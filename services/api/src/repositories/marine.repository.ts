import { dbRepository } from './db.repository.js';
import { logger } from '../observability/logger.js';

export interface MarineObservationRecord {
  id: string;
  providerId: string;
  datasetId: string;
  variableName: string;
  value: number;
  unit: string;
  observationTimestamp: string;
  retrievalTimestamp: string;
  latitude: number;
  longitude: number;
  spatialResolution?: string;
  qualityFlags: Record<string, any>;
  metadata: Record<string, any>;
  sourceRecordId?: string;
  freshnessStatus: string;
  createdAt: string;
}

export interface IngestionRunRecord {
  id: string;
  providerId: string;
  datasetId: string;
  triggeredBy: string;
  status: 'RUNNING' | 'SUCCESS' | 'PARTIAL' | 'FAILED';
  recordsReceived: number;
  recordsAccepted: number;
  recordsRejected: number;
  recordsSkipped: number;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
}

export class MarineRepository {
  private memoryObservations: Map<string, MarineObservationRecord> = new Map();
  private memoryRuns: IngestionRunRecord[] = [];

  constructor() {
    this.initSampleObservations();
  }

  private initSampleObservations(): void {
    const samples: MarineObservationRecord[] = [
      {
        id: 'obs-omm-mandapam-waves',
        providerId: 'OPEN_METEO_MARINE',
        datasetId: 'GLOBAL_MARINE_WAVE_CURRENT',
        variableName: 'significant_wave_height',
        value: 0.78,
        unit: 'm',
        observationTimestamp: new Date().toISOString(),
        retrievalTimestamp: new Date().toISOString(),
        latitude: 9.28,
        longitude: 79.12,
        spatialResolution: '0.05 degree (~5 km)',
        qualityFlags: { model: 'ECMWF/Copernicus', rangeValidation: 'PASSED' },
        metadata: {
          licensing: 'CC-BY 4.0',
          wave_period_s: 9.65,
          wave_direction_deg: 187,
          wind_wave_height_m: 0.28,
          current_velocity_ms: 0.14,
          current_direction_deg: 45,
          location_name: 'Mandapam Coastal Waters'
        },
        sourceRecordId: 'omm-current-9.28-79.12',
        freshnessStatus: 'LIVE',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'obs-omm-tuticorin-waves',
        providerId: 'OPEN_METEO_MARINE',
        datasetId: 'GLOBAL_MARINE_WAVE_CURRENT',
        variableName: 'significant_wave_height',
        value: 0.85,
        unit: 'm',
        observationTimestamp: new Date(Date.now() - 3600000).toISOString(), // 1h ago
        retrievalTimestamp: new Date().toISOString(),
        latitude: 8.75,
        longitude: 78.45,
        spatialResolution: '0.05 degree (~5 km)',
        qualityFlags: { model: 'ECMWF/Copernicus', rangeValidation: 'PASSED' },
        metadata: {
          licensing: 'CC-BY 4.0',
          wave_period_s: 8.9,
          wave_direction_deg: 175,
          wind_wave_height_m: 0.32,
          current_velocity_ms: 0.19,
          current_direction_deg: 52,
          location_name: 'Thoothukudi Offshore'
        },
        sourceRecordId: 'omm-current-8.75-78.45',
        freshnessStatus: 'LIVE',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'obs-omm-palkbay-waves',
        providerId: 'OPEN_METEO_MARINE',
        datasetId: 'GLOBAL_MARINE_WAVE_CURRENT',
        variableName: 'significant_wave_height',
        value: 0.62,
        unit: 'm',
        observationTimestamp: new Date(Date.now() - 7200000).toISOString(), // 2h ago
        retrievalTimestamp: new Date().toISOString(),
        latitude: 9.75,
        longitude: 79.40,
        spatialResolution: '0.05 degree (~5 km)',
        qualityFlags: { model: 'ECMWF/Copernicus', rangeValidation: 'PASSED' },
        metadata: {
          licensing: 'CC-BY 4.0',
          wave_period_s: 7.8,
          wave_direction_deg: 165,
          wind_wave_height_m: 0.22,
          current_velocity_ms: 0.11,
          current_direction_deg: 38,
          location_name: 'Palk Bay North'
        },
        sourceRecordId: 'omm-current-9.75-79.40',
        freshnessStatus: 'LIVE',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'obs-incois-mandapam-pfz',
        providerId: 'INCOIS_PFZ',
        datasetId: 'PFZ_ADVISORY_SECTOR',
        variableName: 'pfz_suitability_score',
        value: 0.88,
        unit: 'score',
        observationTimestamp: new Date().toISOString(),
        retrievalTimestamp: new Date().toISOString(),
        latitude: 9.20,
        longitude: 79.25,
        spatialResolution: 'Sector Polygon (~4 km radius)',
        qualityFlags: { advisoryType: 'Potential Fishing Zone', validation: 'VERIFIED_ARCHIVE' },
        metadata: {
          licensing: 'Open Government Data (OGD) India',
          target_species: ['Tuna', 'Mackerel', 'Sardine'],
          depth_m: 22,
          bearing_deg: 145,
          distance_km: 18.5,
          landing_center: 'Mandapam Fish Landing Centre'
        },
        sourceRecordId: 'incois-pfz-mandapam-01',
        freshnessStatus: 'CACHED',
        createdAt: new Date().toISOString(),
      }
    ];

    for (const sample of samples) {
      this.memoryObservations.set(sample.id, sample);
    }
  }

  async saveObservations(observations: MarineObservationRecord[]): Promise<{ accepted: number; skipped: number }> {
    let accepted = 0;
    let skipped = 0;

    for (const obs of observations) {
      if (dbRepository.getIsConnected()) {
        try {
          const res = await dbRepository.query<any>(
            `INSERT INTO marine_observations (
              id, provider_id, dataset_id, variable_name, value, unit,
              observation_timestamp, retrieval_timestamp, latitude, longitude,
              spatial_resolution, quality_flags, metadata, source_record_id, freshness_status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            ON CONFLICT (provider_id, dataset_id, variable_name, observation_timestamp, latitude, longitude) DO NOTHING
            RETURNING id`,
            [
              obs.id,
              obs.providerId,
              obs.datasetId,
              obs.variableName,
              obs.value,
              obs.unit,
              new Date(obs.observationTimestamp),
              new Date(obs.retrievalTimestamp),
              obs.latitude,
              obs.longitude,
              obs.spatialResolution || null,
              JSON.stringify(obs.qualityFlags || {}),
              JSON.stringify(obs.metadata || {}),
              obs.sourceRecordId || null,
              obs.freshnessStatus || 'LIVE',
            ]
          );

          if (res.length > 0) {
            accepted++;
          } else {
            skipped++;
          }
        } catch (err: any) {
          logger.warn('Failed to insert observation into PostgreSQL, caching in memory', { error: err.message, obsId: obs.id });
          this.memoryObservations.set(obs.id, obs);
          accepted++;
        }
      } else {
        if (!this.memoryObservations.has(obs.id)) {
          this.memoryObservations.set(obs.id, obs);
          accepted++;
        } else {
          skipped++;
        }
      }
    }

    return { accepted, skipped };
  }

  async queryObservations(filters: {
    providerId?: string;
    variableName?: string;
    freshnessStatus?: string;
    minLat?: number;
    maxLat?: number;
    minLon?: number;
    maxLon?: number;
    fromTime?: string;
    toTime?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ observations: MarineObservationRecord[]; total: number }> {
    const limit = Math.min(filters.limit || 50, 200);
    const offset = filters.offset || 0;

    if (dbRepository.getIsConnected()) {
      try {
        const conditions: string[] = ['1=1'];
        const values: any[] = [];
        let pIndex = 1;

        if (filters.providerId) {
          conditions.push(`provider_id = $${pIndex++}`);
          values.push(filters.providerId);
        }
        if (filters.variableName) {
          conditions.push(`variable_name = $${pIndex++}`);
          values.push(filters.variableName);
        }
        if (filters.freshnessStatus) {
          conditions.push(`freshness_status = $${pIndex++}`);
          values.push(filters.freshnessStatus);
        }
        if (filters.minLat !== undefined && filters.maxLat !== undefined) {
          conditions.push(`latitude BETWEEN $${pIndex++} AND $${pIndex++}`);
          values.push(filters.minLat, filters.maxLat);
        }
        if (filters.minLon !== undefined && filters.maxLon !== undefined) {
          conditions.push(`longitude BETWEEN $${pIndex++} AND $${pIndex++}`);
          values.push(filters.minLon, filters.maxLon);
        }
        if (filters.fromTime) {
          conditions.push(`observation_timestamp >= $${pIndex++}`);
          values.push(new Date(filters.fromTime));
        }
        if (filters.toTime) {
          conditions.push(`observation_timestamp <= $${pIndex++}`);
          values.push(new Date(filters.toTime));
        }

        const countQuery = `SELECT COUNT(*) as total FROM marine_observations WHERE ${conditions.join(' AND ')}`;
        const countRes = await dbRepository.query<{ total: string }>(countQuery, values);
        const total = parseInt(countRes[0]?.total || '0', 10);

        const dataQuery = `
          SELECT id, provider_id AS "providerId", dataset_id AS "datasetId",
                 variable_name AS "variableName", value, unit,
                 observation_timestamp AS "observationTimestamp",
                 retrieval_timestamp AS "retrievalTimestamp",
                 latitude, longitude, spatial_resolution AS "spatialResolution",
                 quality_flags AS "qualityFlags", metadata,
                 source_record_id AS "sourceRecordId",
                 freshness_status AS "freshnessStatus",
                 created_at AS "createdAt"
          FROM marine_observations
          WHERE ${conditions.join(' AND ')}
          ORDER BY observation_timestamp DESC
          LIMIT $${pIndex++} OFFSET $${pIndex++}
        `;
        values.push(limit, offset);

        const rows = await dbRepository.query<MarineObservationRecord>(dataQuery, values);
        return { observations: rows, total };
      } catch (err: any) {
        logger.warn('Database query failed, reading from memory cache', { error: err.message });
      }
    }

    // In-memory fallback
    let list = Array.from(this.memoryObservations.values());
    if (filters.providerId) {
      list = list.filter(o => o.providerId.toUpperCase() === filters.providerId!.toUpperCase());
    }
    if (filters.variableName) {
      list = list.filter(o => o.variableName.toLowerCase() === filters.variableName!.toLowerCase());
    }
    if (filters.freshnessStatus) {
      list = list.filter(o => o.freshnessStatus.toUpperCase() === filters.freshnessStatus!.toUpperCase());
    }
    if (filters.minLat !== undefined && filters.maxLat !== undefined) {
      list = list.filter(o => o.latitude >= filters.minLat! && o.latitude <= filters.maxLat!);
    }
    if (filters.minLon !== undefined && filters.maxLon !== undefined) {
      list = list.filter(o => o.longitude >= filters.minLon! && o.longitude <= filters.maxLon!);
    }
    if (filters.fromTime) {
      const fromMs = new Date(filters.fromTime).getTime();
      if (!isNaN(fromMs)) {
        list = list.filter(o => new Date(o.observationTimestamp).getTime() >= fromMs);
      }
    }
    if (filters.toTime) {
      const toMs = new Date(filters.toTime).getTime();
      if (!isNaN(toMs)) {
        list = list.filter(o => new Date(o.observationTimestamp).getTime() <= toMs);
      }
    }

    const total = list.length;
    const observations = list.slice(offset, offset + limit);
    return { observations, total };
  }

  async recordIngestionRun(run: IngestionRunRecord): Promise<void> {
    this.memoryRuns.unshift(run);

    if (dbRepository.getIsConnected()) {
      try {
        await dbRepository.query(
          `INSERT INTO ingestion_runs (
            id, provider_id, dataset_id, triggered_by, status,
            records_received, records_accepted, records_rejected, records_skipped,
            error_message, started_at, completed_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            run.id,
            run.providerId,
            run.datasetId,
            run.triggeredBy,
            run.status,
            run.recordsReceived,
            run.recordsAccepted,
            run.recordsRejected,
            run.recordsSkipped,
            run.errorMessage || null,
            new Date(run.startedAt),
            run.completedAt ? new Date(run.completedAt) : null,
          ]
        );
      } catch (err: any) {
        logger.warn('Failed to record ingestion run in PostgreSQL', { error: err.message });
      }
    }
  }

  async listIngestionRuns(limit = 10): Promise<IngestionRunRecord[]> {
    if (dbRepository.getIsConnected()) {
      try {
        const rows = await dbRepository.query<any>(
          `SELECT id, provider_id AS "providerId", dataset_id AS "datasetId",
                  triggered_by AS "triggeredBy", status,
                  records_received AS "recordsReceived", records_accepted AS "recordsAccepted",
                  records_rejected AS "recordsRejected", records_skipped AS "recordsSkipped",
                  error_message AS "errorMessage", started_at AS "startedAt", completed_at AS "completedAt"
           FROM ingestion_runs
           ORDER BY started_at DESC
           LIMIT $1`,
          [limit]
        );
        return rows;
      } catch (err: any) {
        // Fallback to memory
      }
    }
    return this.memoryRuns.slice(0, limit);
  }

  // --- Phase 6: PFZ Candidates Repository Support ---

  private defaultPFZCandidates: PFZCandidateRecord[] = [
    {
      candidateId: 'PFZ-OFFICIAL-INCOIS-01',
      evidenceType: 'OFFICIAL_INCOIS_ADVISORY',
      nameEn: 'Mandapam South-East Advisory',
      nameTa: 'மண்டபம் தென்கிழக்கு அறிவிப்பு',
      landingCenterEn: 'Mandapam Fish Landing Centre',
      landingCenterTa: 'மண்டபம் மீன்பிடி தளம்',
      bearingDeg: 145,
      distanceKm: 18.5,
      centerLat: 9.125,
      centerLon: 79.280,
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [79.2439, 9.125],
          [79.2529, 9.143],
          [79.2800, 9.161],
          [79.3071, 9.143],
          [79.3161, 9.125],
          [79.3071, 9.107],
          [79.2800, 9.089],
          [79.2529, 9.107],
          [79.2439, 9.125]
        ]]
      },
      environmentalSuitabilityScore: 0.88,
      scoreDefinition: 'Multi-criteria oceanographic suitability index based on SST front, chlorophyll bloom, currents, and bathymetry.',
      modelVersion: 'aazhi-pfz-multi-criteria-v1.0',
      confidenceLevel: 'HIGH',
      safetyStatus: 'SAFE',
      distanceToImblKm: 18.2,
      freshnessStatus: 'CACHED',
      dataFreshnessHours: 4.0,
      factorBreakdown: {
        sst_celsius: 28.4,
        sst_score: 0.95,
        chlorophyll_mg_m3: 1.45,
        chlorophyll_score: 0.95,
        current_velocity_ms: 0.22,
        current_score: 0.90,
        bathymetry_depth_m: 22.0,
        bathymetry_score: 0.95,
        factors_contributing: ['Sea Surface Temperature', 'Chlorophyll-a Plume', 'Ocean Currents Drift', 'Continental Shelf Bathymetry'],
        factors_missing: [],
        weights_applied: { sst: 0.35, chlorophyll: 0.35, currents: 0.15, bathymetry: 0.15 }
      },
      contributingObservations: ['INCOIS-PFZ-TN-01', 'OM-LIVE-GULF-OF-MANNAR'],
      targetSpeciesEn: ['Sardines', 'Mackerel', 'Tuna', 'Carangids'],
      targetSpeciesTa: ['மத்தி', 'கானாங்கெளுத்தி', 'சூரை', 'காரை'],
      advisoryTextEn: 'Official INCOIS PFZ Bulletin: Oceanic convergence with 0.88 environmental suitability score.',
      advisoryTextTa: 'இன்காய்ஸ் அதிகாரப்பூர்வ அறிவிப்பு: 0.88 சுற்றுச்சூழல் பொருத்தப்பாட்டுடன் கூடிய கடல் சங்கமப் பகுதி.',
      validFrom: new Date().toISOString(),
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      source: 'INCOIS Official Marine Advisory Bulletin',
      limitations: 'Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence.',
      catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
    },
    {
      candidateId: 'PFZ-OFFICIAL-INCOIS-02',
      evidenceType: 'OFFICIAL_INCOIS_ADVISORY',
      nameEn: 'Thoothukudi Offshore Advisory',
      nameTa: 'தூத்துக்குடி ஆழ்கடல் அறிவிப்பு',
      landingCenterEn: 'Thoothukudi New Fishing Harbour',
      landingCenterTa: 'தூத்துக்குடி புதிய மீன்பிடி துறைமுகம்',
      bearingDeg: 110,
      distanceKm: 28.0,
      centerLat: 8.710,
      centerLon: 78.420,
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [78.3839, 8.710],
          [78.3929, 8.728],
          [78.4200, 8.746],
          [78.4471, 8.728],
          [78.4561, 8.710],
          [78.4471, 8.692],
          [78.4200, 8.674],
          [78.3929, 8.692],
          [78.3839, 8.710]
        ]]
      },
      environmentalSuitabilityScore: 0.81,
      scoreDefinition: 'Multi-criteria oceanographic suitability index based on SST front, chlorophyll bloom, currents, and bathymetry.',
      modelVersion: 'aazhi-pfz-multi-criteria-v1.0',
      confidenceLevel: 'HIGH',
      safetyStatus: 'SAFE',
      distanceToImblKm: 52.4,
      freshnessStatus: 'CACHED',
      dataFreshnessHours: 4.0,
      factorBreakdown: {
        sst_celsius: 27.9,
        sst_score: 0.95,
        chlorophyll_mg_m3: 2.10,
        chlorophyll_score: 0.95,
        current_velocity_ms: 0.19,
        current_score: 0.90,
        bathymetry_depth_m: 45.0,
        bathymetry_score: 0.95,
        factors_contributing: ['Sea Surface Temperature', 'Chlorophyll-a Plume', 'Ocean Currents Drift', 'Continental Shelf Bathymetry'],
        factors_missing: [],
        weights_applied: { sst: 0.35, chlorophyll: 0.35, currents: 0.15, bathymetry: 0.15 }
      },
      contributingObservations: ['INCOIS-PFZ-TN-02', 'OM-LIVE-TUTICORIN'],
      targetSpeciesEn: ['Seer Fish', 'Ribbon Fish', 'Yellowfin Tuna'],
      targetSpeciesTa: ['வஞ்சிரம்', 'வாளை', 'மஞ்சள் துடுப்பு சூரை'],
      advisoryTextEn: 'Official INCOIS PFZ Bulletin: Oceanic convergence with 0.81 environmental suitability score.',
      advisoryTextTa: 'இன்காய்ஸ் அதிகாரப்பூர்வ அறிவிப்பு: 0.81 சுற்றுச்சூழல் பொருத்தப்பாட்டுடன் கூடிய கடல் சங்கமப் பகுதி.',
      validFrom: new Date().toISOString(),
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      source: 'INCOIS Official Marine Advisory Bulletin',
      limitations: 'Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence.',
      catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
    },
    {
      candidateId: 'PFZ-AAZHI-CAND-01',
      evidenceType: 'AAZHI_DERIVED_CANDIDATE',
      nameEn: 'Palk Bay Central Upwelling Plume',
      nameTa: 'பாக் விரிகுடா மத்திய நீர் சுழற்சி முகப்பு',
      landingCenterEn: 'Mandapam Fish Landing Centre',
      landingCenterTa: 'மண்டபம் மீன்பிடி தளம்',
      bearingDeg: 75,
      distanceKm: 14.0,
      centerLat: 9.320,
      centerLon: 79.180,
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [79.1439, 9.320],
          [79.1529, 9.338],
          [79.1800, 9.356],
          [79.2071, 9.338],
          [79.2161, 9.320],
          [79.2071, 9.302],
          [79.1800, 9.284],
          [79.1529, 9.302],
          [79.1439, 9.320]
        ]]
      },
      environmentalSuitabilityScore: 0.84,
      scoreDefinition: 'Multi-criteria oceanographic suitability index based on SST front, chlorophyll bloom, currents, and bathymetry.',
      modelVersion: 'aazhi-pfz-multi-criteria-v1.0',
      confidenceLevel: 'HIGH',
      safetyStatus: 'SAFE',
      distanceToImblKm: 15.6,
      freshnessStatus: 'LIVE',
      dataFreshnessHours: 1.5,
      factorBreakdown: {
        sst_celsius: 28.7,
        sst_score: 0.95,
        chlorophyll_mg_m3: 1.65,
        chlorophyll_score: 0.95,
        current_velocity_ms: 0.18,
        current_score: 0.90,
        bathymetry_depth_m: 16.0,
        bathymetry_score: 0.95,
        factors_contributing: ['Sea Surface Temperature', 'Chlorophyll-a Plume', 'Ocean Currents Drift', 'Continental Shelf Bathymetry'],
        factors_missing: [],
        weights_applied: { sst: 0.35, chlorophyll: 0.35, currents: 0.15, bathymetry: 0.15 }
      },
      contributingObservations: ['OM-LIVE-PALK-BAY', 'VEDAS-CHL-01'],
      targetSpeciesEn: ['Pelagic Aggregations (Sardine / Ribbon Fish)'],
      targetSpeciesTa: ['மேற்பரப்பு மீன் கூட்டங்கள் (மத்தி / வாளை)'],
      advisoryTextEn: 'AAZHI Derived Candidate: Frontal gradient (0.84 score) derived from satellite & physical oceanographic parameters.',
      advisoryTextTa: 'ஆழி மாதிரிப் பகுதி: செயற்கைக்கோள் மற்றும் கடலியல் காரணிகள் மூலம் கண்டறியப்பட்ட சங்கமப் பகுதி (மதிப்பீடு: 0.84).',
      validFrom: new Date().toISOString(),
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      source: 'AAZHI Multi-Criteria Oceanographic Engine (ECMWF + VEDAS Baseline)',
      limitations: 'Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence.',
      catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
    },
    {
      candidateId: 'PFZ-AAZHI-CAND-02',
      evidenceType: 'AAZHI_DERIVED_CANDIDATE',
      nameEn: 'Gulf of Mannar Shelf Edge Eddy',
      nameTa: 'மன்னார் வளைகுடா கண்டத்திட்டு சுழல் பகுதி',
      landingCenterEn: 'Thoothukudi New Fishing Harbour',
      landingCenterTa: 'தூத்துக்குடி புதிய மீன்பிடி துறைமுகம்',
      bearingDeg: 125,
      distanceKm: 22.0,
      centerLat: 8.850,
      centerLon: 78.580,
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [78.5439, 8.850],
          [78.5529, 8.868],
          [78.5800, 8.886],
          [78.6071, 8.868],
          [78.6161, 8.850],
          [78.6071, 8.832],
          [78.5800, 8.814],
          [78.5529, 8.832],
          [78.5439, 8.850]
        ]]
      },
      environmentalSuitabilityScore: 0.82,
      scoreDefinition: 'Multi-criteria oceanographic suitability index based on SST front, chlorophyll bloom, currents, and bathymetry.',
      modelVersion: 'aazhi-pfz-multi-criteria-v1.0',
      confidenceLevel: 'HIGH',
      safetyStatus: 'SAFE',
      distanceToImblKm: 38.1,
      freshnessStatus: 'LIVE',
      dataFreshnessHours: 1.8,
      factorBreakdown: {
        sst_celsius: 28.2,
        sst_score: 0.95,
        chlorophyll_mg_m3: 1.85,
        chlorophyll_score: 0.95,
        current_velocity_ms: 0.25,
        current_score: 0.90,
        bathymetry_depth_m: 38.0,
        bathymetry_score: 0.95,
        factors_contributing: ['Sea Surface Temperature', 'Chlorophyll-a Plume', 'Ocean Currents Drift', 'Continental Shelf Bathymetry'],
        factors_missing: [],
        weights_applied: { sst: 0.35, chlorophyll: 0.35, currents: 0.15, bathymetry: 0.15 }
      },
      contributingObservations: ['OM-LIVE-TUTICORIN', 'MOSDAC-SST-02'],
      targetSpeciesEn: ['Pelagic Aggregations (Sardine / Ribbon Fish)'],
      targetSpeciesTa: ['மேற்பரப்பு மீன் கூட்டங்கள் (மத்தி / வாளை)'],
      advisoryTextEn: 'AAZHI Derived Candidate: Frontal gradient (0.82 score) derived from satellite & physical oceanographic parameters.',
      advisoryTextTa: 'ஆழி மாதிரிப் பகுதி: செயற்கைக்கோள் மற்றும் கடலியல் காரணிகள் மூலம் கண்டறியப்பட்ட சங்கமப் பகுதி (மதிப்பீடு: 0.82).',
      validFrom: new Date().toISOString(),
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      source: 'AAZHI Multi-Criteria Oceanographic Engine (Copernicus + MOSDAC Baseline)',
      limitations: 'Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence.',
      catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
    }
  ];

  queryPFZCandidates(filters: {
    minLat?: number;
    maxLat?: number;
    minLon?: number;
    maxLon?: number;
    evidenceType?: string;
    minScore?: number;
    limit?: number;
    offset?: number;
  }): { candidates: PFZCandidateRecord[]; total: number } {
    let list = this.defaultPFZCandidates;

    if (filters.minLat !== undefined) {
      list = list.filter(c => c.centerLat >= filters.minLat!);
    }
    if (filters.maxLat !== undefined) {
      list = list.filter(c => c.centerLat <= filters.maxLat!);
    }
    if (filters.minLon !== undefined) {
      list = list.filter(c => c.centerLon >= filters.minLon!);
    }
    if (filters.maxLon !== undefined) {
      list = list.filter(c => c.centerLon <= filters.maxLon!);
    }
    if (filters.evidenceType && filters.evidenceType !== 'ALL') {
      list = list.filter(c => c.evidenceType === filters.evidenceType);
    }
    if (filters.minScore !== undefined && filters.minScore > 0) {
      list = list.filter(c => c.environmentalSuitabilityScore >= filters.minScore!);
    }

    const total = list.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 50;
    const paginated = list.slice(offset, offset + limit);

    return { candidates: paginated, total };
  }

  getPFZCandidateById(id: string): PFZCandidateRecord | null {
    return this.defaultPFZCandidates.find(c => c.candidateId === id) || null;
  }
}

export interface PFZCandidateRecord {
  candidateId: string;
  evidenceType: 'OFFICIAL_INCOIS_ADVISORY' | 'AAZHI_DERIVED_CANDIDATE';
  nameEn: string;
  nameTa: string;
  landingCenterEn: string;
  landingCenterTa: string;
  bearingDeg: number;
  distanceKm: number;
  centerLat: number;
  centerLon: number;
  geometry: Record<string, any>;
  environmentalSuitabilityScore: number;
  scoreDefinition: string;
  modelVersion: string;
  confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  safetyStatus: 'SAFE' | 'WARNING' | 'CRITICAL_HAZARD';
  distanceToImblKm: number;
  freshnessStatus: string;
  dataFreshnessHours: number;
  factorBreakdown: Record<string, any>;
  contributingObservations: string[];
  targetSpeciesEn: string[];
  targetSpeciesTa: string[];
  advisoryTextEn: string;
  advisoryTextTa: string;
  validFrom: string;
  validUntil: string;
  source: string;
  limitations: string;
  catchProbabilityStatement: string;
}

export const marineRepository = new MarineRepository();
