import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../middleware/rbac.middleware.js';
import { AppError } from '../middleware/error.middleware.js';
import { aiClient } from '../clients/ai.client.js';
import { vesselRepository, VesselPositionRecord } from '../repositories/vessel.repository.js';
import { auditRepository } from '../repositories/audit.repository.js';

export const vesselRouter: Router = Router();

const SCIENTIFIC_DISCLAIMER =
  'Vessel behaviour patterns do not prove fishing activity, and prolonged dwell does not prove fishing, catch success, or fish abundance. ' +
  'Telemetry does not establish vessel intent or legality. ' +
  'Absence of vessel observations does not imply absence of vessels from sea due to potential reception gaps.';

function validateBounds(
  minLatStr?: string,
  maxLatStr?: string,
  minLonStr?: string,
  maxLonStr?: string
): { minLat?: number; maxLat?: number; minLon?: number; maxLon?: number } {
  let minLat: number | undefined;
  let maxLat: number | undefined;
  let minLon: number | undefined;
  let maxLon: number | undefined;

  if (minLatStr !== undefined) {
    minLat = parseFloat(minLatStr);
    if (isNaN(minLat) || minLat < -90 || minLat > 90) {
      throw new AppError('minLat must be a valid float between -90 and 90.', 400, 'INVALID_QUERY_PARAM');
    }
  }

  if (maxLatStr !== undefined) {
    maxLat = parseFloat(maxLatStr);
    if (isNaN(maxLat) || maxLat < -90 || maxLat > 90) {
      throw new AppError('maxLat must be a valid float between -90 and 90.', 400, 'INVALID_QUERY_PARAM');
    }
  }

  if (minLonStr !== undefined) {
    minLon = parseFloat(minLonStr);
    if (isNaN(minLon) || minLon < -180 || minLon > 180) {
      throw new AppError('minLon must be a valid float between -180 and 180.', 400, 'INVALID_QUERY_PARAM');
    }
  }

  if (maxLonStr !== undefined) {
    maxLon = parseFloat(maxLonStr);
    if (isNaN(maxLon) || maxLon < -180 || maxLon > 180) {
      throw new AppError('maxLon must be a valid float between -180 and 180.', 400, 'INVALID_QUERY_PARAM');
    }
  }

  if (minLat !== undefined && maxLat !== undefined && minLat > maxLat) {
    throw new AppError('minLat cannot be greater than maxLat.', 400, 'INVALID_BOUNDS');
  }

  if (minLon !== undefined && maxLon !== undefined && minLon > maxLon) {
    throw new AppError('minLon cannot be greater than maxLon.', 400, 'INVALID_BOUNDS');
  }

  return { minLat, maxLat, minLon, maxLon };
}

/**
 * GET /api/v1/vessels/status
 * Reports telemetry feed status, connection state, and scientific caveats.
 */
vesselRouter.get('/status', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const aiStatus = await aiClient.getVesselStatus();

    res.status(200).json({
      success: true,
      data: {
        service: 'AAZHI Vessel Behaviour Intelligence',
        version: '1.0.0',
        liveAisFeedStatus: 'UNAVAILABLE',
        liveFeedCaveat: 'No authorized hardware AIS receiver or real-time stream configured in current deployment.',
        fallbackStore: 'ACTIVE (In-Memory Geodesic Kinematic Engine with Seeded Regional Tracks)',
        postgisStatus: 'UNAVAILABLE - Windows host PostgreSQL missing PostGIS extension; using in-memory Haversine spatial fallback',
        dataClassification: 'DEMO',
        aiMicroserviceConnected: aiStatus !== null,
        supportedEvents: ['SLOW_DWELL_CLUSTER', 'TRANSIT_CHANNEL', 'STATIONARY_ANCHORAGE'],
        limitations: [
          'Vessel behaviour patterns do not prove fishing activity, catch success, or fish abundance.',
          'Vessel speed or dwell time does not establish vessel intent, legality, or gear deployment.',
          'Absence of vessel observation does not imply absence of vessels from sea (coverage gaps exist).'
        ]
      },
      meta: {
        timestamp: new Date().toISOString(),
        disclaimer: SCIENTIFIC_DISCLAIMER
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/vessels/tracks
 * Query vessel tracks with bounds, time window, and privacy masking.
 */
vesselRouter.get('/tracks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bounds = validateBounds(
      req.query.minLat as string,
      req.query.maxLat as string,
      req.query.minLon as string,
      req.query.maxLon as string
    );

    const fromTime = req.query.fromTime as string;
    const toTime = req.query.toTime as string;
    const vesselId = req.query.vesselId as string;
    const limit = Math.min(parseInt(req.query.limit as string, 10) || 50, 200);
    const offset = Math.max(parseInt(req.query.offset as string, 10) || 0, 0);

    // Try AI service first
    let tracks: any[] = [];
    let dataSource = 'IN_MEMORY_FALLBACK';

    const aiTracks = await aiClient.getVesselTracks({
      minLat: bounds.minLat,
      maxLat: bounds.maxLat,
      minLon: bounds.minLon,
      maxLon: bounds.maxLon,
      fromTime,
      toTime,
      vesselId,
      limit,
      offset
    });

    if (aiTracks && Array.isArray(aiTracks.tracks) && aiTracks.tracks.length > 0) {
      tracks = aiTracks.tracks;
      dataSource = 'AI_MICROSERVICE';
    } else {
      // Fallback to local repository
      const localResult = vesselRepository.queryTracks({
        minLat: bounds.minLat,
        maxLat: bounds.maxLat,
        minLon: bounds.minLon,
        maxLon: bounds.maxLon,
        fromTime,
        toTime,
        vesselId,
        limit,
        offset
      });
      tracks = localResult.tracks;
    }

    // Role-based privacy preservation:
    // If user is not ADMIN or AUTHORITY, mask raw vesselId
    const isPrivileged = req.user && (req.user.role === 'ADMIN' || req.user.role === 'AUTHORITY');
    const sanitizedTracks = tracks.map((t) => {
      const maskedId = t.vesselIdMasked || t.vessel_id_masked || `${(t.vesselId || t.vessel_id || 'IND').slice(0, 5)}****`;
      const rawId = t.vesselId || t.vessel_id || maskedId;
      const positions = (t.positions || []).map((p: any) => ({
        latitude: p.latitude ?? p.lat,
        longitude: p.longitude ?? p.lon,
        timestamp: p.timestamp,
        sog: p.sog ?? p.sog_knots ?? 0,
        cog: p.cog ?? p.cog_deg ?? 0,
        heading: p.heading ?? p.heading_deg,
        source: p.source ?? p.data_source ?? 'DEMO',
        dataQuality: p.dataQuality ?? 'GOOD'
      }));

      const lats = positions.map((p: any) => p.latitude);
      const lons = positions.map((p: any) => p.longitude);
      const minLat = lats.length > 0 ? Math.min(...lats) : (t.minLat ?? 0);
      const maxLat = lats.length > 0 ? Math.max(...lats) : (t.maxLat ?? 0);
      const minLon = lons.length > 0 ? Math.min(...lons) : (t.minLon ?? 0);
      const maxLon = lons.length > 0 ? Math.max(...lons) : (t.maxLon ?? 0);

      return {
        segmentId: t.segmentId || t.segment_id || t.trackSegmentId || `seg-${Date.now()}`,
        vesselId: isPrivileged ? rawId : maskedId,
        vesselIdMasked: maskedId,
        minLat,
        maxLat,
        minLon,
        maxLon,
        startTime: t.startTime || t.start_time || t.firstObserved,
        endTime: t.endTime || t.end_time || t.lastObserved,
        positions,
        kinematics: {
          totalDistanceKm: t.kinematics?.totalDistanceKm ?? t.total_distance_km ?? 0,
          averageSpeedKnots: t.kinematics?.averageSpeedKnots ?? t.avg_speed_knots ?? 0,
          maxSpeedKnots: t.kinematics?.maxSpeedKnots ?? t.max_speed_knots ?? 0,
          dwellTimeMins: t.kinematics?.dwellTimeMins ?? t.dwell_time_mins ?? 0,
          meanHeadingDegrees: t.kinematics?.meanHeadingDegrees ?? 0
        },
        dataQuality: t.dataQuality || t.data_quality || { gapCount: 0, observationCount: positions.length },
        provenance: t.provenance || 'DEMO'
      };
    });

    res.status(200).json({
      success: true,
      data: {
        tracks: sanitizedTracks,
        total: sanitizedTracks.length,
        dataSource,
        isPrivilegedView: !!isPrivileged
      },
      meta: {
        timestamp: new Date().toISOString(),
        disclaimer: SCIENTIFIC_DISCLAIMER
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/vessels/events
 * Query behaviour analysis events (dwell, transit, anchor).
 */
vesselRouter.get('/events', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bounds = validateBounds(
      req.query.minLat as string,
      req.query.maxLat as string,
      req.query.minLon as string,
      req.query.maxLon as string
    );

    const eventType = req.query.eventType as string;
    const limit = Math.min(parseInt(req.query.limit as string, 10) || 50, 200);
    const offset = Math.max(parseInt(req.query.offset as string, 10) || 0, 0);

    let events: any[] = [];
    let dataSource = 'IN_MEMORY_FALLBACK';

    const aiEvents = await aiClient.getVesselEvents({
      minLat: bounds.minLat,
      maxLat: bounds.maxLat,
      minLon: bounds.minLon,
      maxLon: bounds.maxLon,
      eventType,
      limit,
      offset
    });

    if (aiEvents && Array.isArray(aiEvents.events) && aiEvents.events.length > 0) {
      events = aiEvents.events;
      dataSource = 'AI_MICROSERVICE';
    } else {
      const localResult = vesselRepository.queryEvents({
        minLat: bounds.minLat,
        maxLat: bounds.maxLat,
        minLon: bounds.minLon,
        maxLon: bounds.maxLon,
        eventType,
        limit,
        offset
      });
      events = localResult.events;
    }

    const isPrivileged = req.user && (req.user.role === 'ADMIN' || req.user.role === 'AUTHORITY');
    const sanitizedEvents = events.map((e) => {
      const maskedId = e.vesselIdMasked || e.vessel_id_masked || 'IND-****';
      const rawId = e.vesselId || e.vessel_id || maskedId;
      const centroidLat = e.centroidLat ?? e.centroid_lat ?? e.centroid?.lat ?? 0;
      const centroidLon = e.centroidLon ?? e.centroid_lon ?? e.centroid?.lon ?? 0;

      return {
        eventId: e.eventId || e.event_id,
        vesselId: isPrivileged ? rawId : maskedId,
        vesselIdMasked: maskedId,
        eventType: e.eventType || e.event_type,
        startTime: e.startTime || e.start_time,
        endTime: e.endTime || e.end_time,
        durationMins: e.durationMins ?? e.duration_mins ?? 0,
        centroid: {
          lat: centroidLat,
          lon: centroidLon
        },
        centroidLat,
        centroidLon,
        geometry: e.geometry,
        detectionRule: e.detectionRule || e.detection_rule,
        evidenceStrength: e.evidenceStrength || e.evidence_strength || 'HIGH',
        evidence: e.evidence || {
          rule: e.detectionRule || e.detection_rule,
          supportingObservationsCount: e.supportingObservationsCount || e.supporting_observations_count || 1,
          evidenceStrength: e.evidenceStrength || e.evidence_strength || 'HIGH'
        },
        dataQuality: e.dataQuality || e.data_quality || { gapCount: 0, observationCount: 1 },
        freshnessStatus: e.freshnessStatus || e.freshness_status || 'LIVE',
        provenance: e.provenance || 'DEMO',
        limitations: [
          'Vessel behaviour patterns do not prove fishing activity, catch success, or fish abundance.',
          'Telemetry does not establish vessel intent or legality.'
        ],
        scientificDisclaimer: SCIENTIFIC_DISCLAIMER
      };
    });

    res.status(200).json({
      success: true,
      data: {
        events: sanitizedEvents,
        total: sanitizedEvents.length,
        dataSource
      },
      meta: {
        timestamp: new Date().toISOString(),
        disclaimer: SCIENTIFIC_DISCLAIMER
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/vessels/density
 * Query aggregated spatial activity density grid cells.
 */
vesselRouter.get('/density', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bounds = validateBounds(
      req.query.minLat as string,
      req.query.maxLat as string,
      req.query.minLon as string,
      req.query.maxLon as string
    );

    const cellSize = req.query.cellSize ? parseFloat(req.query.cellSize as string) : 0.1;

    let cells: any[] = [];
    let dataSource = 'IN_MEMORY_FALLBACK';

    const aiDensity = await aiClient.getVesselDensity({
      minLat: bounds.minLat,
      maxLat: bounds.maxLat,
      minLon: bounds.minLon,
      maxLon: bounds.maxLon,
      cellSize
    });

    if (aiDensity && Array.isArray(aiDensity.cells) && aiDensity.cells.length > 0) {
      cells = aiDensity.cells;
      dataSource = 'AI_MICROSERVICE';
    } else {
      cells = vesselRepository.queryDensity({
        minLat: bounds.minLat,
        maxLat: bounds.maxLat,
        minLon: bounds.minLon,
        maxLon: bounds.maxLon,
        cellSize
      });
    }

    const sanitizedCells = cells.map((c) => ({
      cellId: c.cellId || c.cell_id,
      bounds: c.bounds,
      centroid: {
        lat: c.centroid?.lat ?? c.centroid_lat,
        lon: c.centroid?.lon ?? c.centroid_lon
      },
      distinctVesselCount: c.distinctVesselCount ?? c.distinct_vessel_count ?? 1,
      observationCount: c.observationCount ?? c.observation_count ?? 1,
      meanDwellTimeMins: c.meanDwellTimeMins ?? c.mean_dwell_time_mins ?? 0,
      predominantActivity: c.predominantActivity || c.predominant_activity || 'SLOW MOVEMENT',
      classificationUncertainty: c.classificationUncertainty ?? c.classification_uncertainty ?? 0.1,
      freshnessStatus: c.freshnessStatus || c.freshness_status || 'LIVE'
    }));

    const totalObs = sanitizedCells.reduce((acc, c) => acc + (c.observationCount || 0), 0);
    const uniqueVessels = sanitizedCells.reduce((acc, c) => acc + (c.distinctVesselCount || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        cells: sanitizedCells,
        totalObservations: totalObs,
        totalUniqueVessels: uniqueVessels,
        resolutionDegrees: cellSize,
        dataSource
      },
      meta: {
        timestamp: new Date().toISOString(),
        disclaimer: SCIENTIFIC_DISCLAIMER
      }
    });
  } catch (err) {
    next(err);
  }
});


/**
 * POST /api/v1/vessels/positions/ingest
 * Ingest authenticated vessel telemetry batch.
 * Restricted to ADMIN and AUTHORITY roles.
 */
vesselRouter.post(
  '/positions/ingest',
  requireAuth,
  requireRole('ADMIN', 'AUTHORITY'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { positions } = req.body;

      if (!Array.isArray(positions) || positions.length === 0) {
        throw new AppError('Payload must contain a non-empty "positions" array.', 400, 'INVALID_POSITION_DATA');
      }

      // Validate position objects
      const validated: VesselPositionRecord[] = [];
      for (let i = 0; i < positions.length; i++) {
        const p = positions[i];
        if (
          typeof p.latitude !== 'number' ||
          p.latitude < -90 ||
          p.latitude > 90 ||
          typeof p.longitude !== 'number' ||
          p.longitude < -180 ||
          p.longitude > 180
        ) {
          throw new AppError(
            `Invalid coordinates at position index ${i}: lat=${p.latitude}, lon=${p.longitude}`,
            400,
            'INVALID_POSITION_DATA'
          );
        }

        if (!p.timestamp || isNaN(Date.parse(p.timestamp))) {
          throw new AppError(`Invalid timestamp at position index ${i}`, 400, 'INVALID_POSITION_DATA');
        }

        if (typeof p.sog === 'number' && p.sog < 0) {
          throw new AppError(`SOG cannot be negative at position index ${i}`, 400, 'INVALID_POSITION_DATA');
        }

        validated.push({
          vesselId: p.vesselId || 'UNKNOWN',
          latitude: p.latitude,
          longitude: p.longitude,
          timestamp: p.timestamp,
          sog: p.sog ?? 0,
          cog: p.cog ?? 0,
          heading: p.heading,
          source: p.source || 'DEMO_MANUAL_INGEST',
          dataQuality: p.dataQuality || 'GOOD'
        });
      }

      // Ingest to local repository
      const ingestedCount = await vesselRepository.ingestPositions(validated);

      // Forward to AI service if reachable
      try {
        await aiClient.ingestVesselPositions(validated);
      } catch {
        // Log forwarding warning without breaking ingestion
      }

      // Audit log the ingestion
      await auditRepository.record({
        actorId: req.user!.id,
        eventType: 'VESSEL_POSITIONS_INGESTED',
        action: `Ingested ${ingestedCount} vessel positions`,
        resourceType: 'VESSEL_DATA',
        resourceId: `batch_${Date.now()}`,
        outcome: 'SUCCESS',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        details: { count: ingestedCount, source: validated[0]?.source }
      });

      res.status(201).json({
        success: true,
        data: {
          ingestedCount,
          status: 'PROCESSED',
          provenance: 'DEMO_AUTHENTICATED_INGEST'
        },
        meta: {
          timestamp: new Date().toISOString(),
          disclaimer: SCIENTIFIC_DISCLAIMER
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
