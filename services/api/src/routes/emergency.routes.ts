import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/rbac.middleware.js';
import { AppError } from '../middleware/error.middleware.js';
import { auditRepository } from '../repositories/audit.repository.js';
import {
  emergencyRepository,
  IncidentType,
  IncidentSeverity,
  IncidentStatus,
  DistressIncidentRecord
} from '../repositories/emergency.repository.js';
import { smsService } from '../services/sms/sms.service.js';

export const emergencyRouter: Router = Router();

const VALID_TYPES = new Set<IncidentType>([
  'VESSEL_CAPSIZED',
  'ENGINE_FAILURE',
  'MEDICAL_EMERGENCY',
  'MAN_OVERBOARD',
  'COLLISION',
  'PIRACY_SECURITY',
  'FIRE_EXPLOSION',
  'OTHER'
]);

const VALID_SEVERITIES = new Set<IncidentSeverity>(['CRITICAL', 'HIGH', 'MODERATE', 'LOW']);

function maskIncidentForPrivacy(incident: DistressIncidentRecord, requesterId: string, requesterRole: string): Record<string, any> {
  const isPrivileged = requesterRole === 'AUTHORITY' || requesterRole === 'ADMIN' || incident.reporter_id === requesterId;

  if (isPrivileged) {
    return incident;
  }

  // Redact private contact details for regular fishermen / public viewers
  const copy: any = { ...incident };
  delete copy.reporter_contact;
  return copy;
}

/**
 * POST /api/v1/emergency/incidents
 * Create a distress incident
 */
emergencyRouter.post(
  '/incidents',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const {
        incident_type,
        severity,
        description,
        latitude,
        longitude,
        is_location_unknown,
        location_description,
        reporter_contact,
        people_affected,
        communication_method
      } = req.body;

      // 1. Validate required fields
      if (!incident_type || !VALID_TYPES.has(incident_type)) {
        return next(new AppError(`Invalid or missing incident_type. Must be one of: ${Array.from(VALID_TYPES).join(', ')}`, 400, 'INVALID_INPUT'));
      }

      if (!severity || !VALID_SEVERITIES.has(severity)) {
        return next(new AppError(`Invalid or missing severity. Must be one of: ${Array.from(VALID_SEVERITIES).join(', ')}`, 400, 'INVALID_INPUT'));
      }

      if (!description || typeof description !== 'string' || description.trim().length === 0) {
        return next(new AppError('Emergency incident description is required.', 400, 'INVALID_INPUT'));
      }

      // 2. Validate coordinates if provided
      let hasValidCoords = false;
      let parsedLat: number | null = null;
      let parsedLon: number | null = null;

      if (latitude !== undefined && latitude !== null && longitude !== undefined && longitude !== null) {
        parsedLat = Number(latitude);
        parsedLon = Number(longitude);

        if (isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90) {
          return next(new AppError('Latitude must be a valid number between -90 and 90 degrees.', 400, 'INVALID_COORDINATES'));
        }
        if (isNaN(parsedLon) || parsedLon < -180 || parsedLon > 180) {
          return next(new AppError('Longitude must be a valid number between -180 and 180 degrees.', 400, 'INVALID_COORDINATES'));
        }
        hasValidCoords = true;
      }

      // Unknown location marked explicitly rather than inventing coordinates
      const locationUnknown = is_location_unknown === true || !hasValidCoords;

      const idempotencyKey = (req.headers['x-idempotency-key'] as string) || req.body.idempotency_key;

      const result = await emergencyRepository.create({
        incident_type,
        severity,
        latitude: locationUnknown ? null : parsedLat,
        longitude: locationUnknown ? null : parsedLon,
        is_location_unknown: locationUnknown,
        location_description,
        description: description.trim(),
        reporter_id: user.id,
        reporter_role: user.role,
        reporter_contact: reporter_contact || user.maskedPhone || user.email,
        people_affected: people_affected !== undefined ? Number(people_affected) : 1,
        communication_method,
        idempotency_key: idempotencyKey
      });

      // Audit log creation event
      await auditRepository.record({
        actorId: user.id,
        eventType: 'EMERGENCY_INCIDENT_CREATED',
        action: `Distress incident declared: ${result.incident.id} (${incident_type}, ${severity})`,
        resourceType: 'DISTRESS_INCIDENT',
        resourceId: result.incident.id,
        outcome: 'SUCCESS',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: (req as any).id,
        details: {
          incidentId: result.incident.id,
          severity,
          incidentType: incident_type,
          isLocationUnknown: locationUnknown,
          isDuplicate: result.isDuplicate
        }
      });

      // Safely attempt SMS notification to reporter without blocking or affecting incident persistence
      smsService.notifyIncidentChange(result.incident).catch(() => {});

      const responseData = maskIncidentForPrivacy(result.incident, user.id, user.role);

      res.status(result.isDuplicate ? 200 : 201).json({
        success: true,
        data: responseData,
        meta: {
          is_duplicate: result.isDuplicate,
          notification_dispatch: result.incident.dispatch_metadata,
          timestamp: new Date().toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/v1/emergency/incidents
 * List distress incidents with filters, pagination, and privacy scoping
 */
emergencyRouter.get(
  '/incidents',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const status = req.query.status as IncidentStatus | undefined;
      const severity = req.query.severity as IncidentSeverity | undefined;
      const incident_type = req.query.incident_type as IncidentType | undefined;
      const limit = parseInt(req.query.limit as string, 10) || 50;
      const offset = parseInt(req.query.offset as string, 10) || 0;

      const result = await emergencyRepository.query({
        status,
        severity,
        incident_type,
        limit,
        offset
      });

      // Apply privacy masking for each incident
      const maskedList = result.incidents.map(inc => maskIncidentForPrivacy(inc, user.id, user.role));

      res.status(200).json({
        success: true,
        data: {
          incidents: maskedList,
          pagination: {
            total: result.total,
            limit,
            offset
          }
        },
        meta: {
          requester_role: user.role,
          dispatch_status: 'NOT_CONFIGURED',
          timestamp: new Date().toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/v1/emergency/incidents/:id
 * Retrieve distress incident by ID
 */
emergencyRouter.get(
  '/incidents/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const { id } = req.params;

      const incident = await emergencyRepository.findById(id);
      if (!incident) {
        return next(new AppError(`Distress incident with ID '${id}' not found.`, 404, 'NOT_FOUND'));
      }

      const maskedData = maskIncidentForPrivacy(incident, user.id, user.role);

      res.status(200).json({
        success: true,
        data: maskedData,
        meta: {
          timestamp: new Date().toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/v1/emergency/incidents/:id/status
 * Update distress incident status with lifecycle transition validation
 */
emergencyRouter.patch(
  '/incidents/:id/status',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const { id } = req.params;
      const { status, notes } = req.body;

      if (!status) {
        return next(new AppError('Missing required field: status', 400, 'INVALID_INPUT'));
      }

      const updateResult = await emergencyRepository.updateStatus(id, status, user.id, user.role, notes);

      if (!updateResult.success) {
        const statusCode = updateResult.error?.includes('not found')
          ? 404
          : updateResult.error?.includes('Only') || updateResult.error?.includes('forbidden')
          ? 403
          : 400;

        // Record security denial if unauthorized transition attempted
        if (statusCode === 403) {
          await auditRepository.record({
            actorId: user.id,
            eventType: 'EMERGENCY_STATUS_UPDATE_DENIED',
            action: `Unauthorized status update attempted on ${id} to ${status}`,
            resourceType: 'DISTRESS_INCIDENT',
            resourceId: id,
            outcome: 'DENIED',
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            requestId: (req as any).id,
            details: { targetStatus: status, error: updateResult.error }
          });
        }

        return next(new AppError(updateResult.error || 'Failed to update incident status.', statusCode, 'STATUS_UPDATE_FAILED'));
      }

      // Record successful status transition in audit log
      await auditRepository.record({
        actorId: user.id,
        eventType: status === 'CANCELLED' ? 'EMERGENCY_INCIDENT_CANCELLED' : 'EMERGENCY_STATUS_UPDATED',
        action: `Incident ${id} transitioned to ${status}`,
        resourceType: 'DISTRESS_INCIDENT',
        resourceId: id,
        outcome: 'SUCCESS',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        requestId: (req as any).id,
        details: { newStatus: status, notes }
      });

      // Safely attempt SMS notification to reporter on status transition
      if (updateResult.incident) {
        smsService.notifyIncidentChange(updateResult.incident).catch(() => {});
      }

      const maskedData = maskIncidentForPrivacy(updateResult.incident!, user.id, user.role);

      res.status(200).json({
        success: true,
        data: maskedData,
        meta: {
          previous_status: updateResult.incident?.status_history[updateResult.incident.status_history.length - 2]?.status,
          current_status: updateResult.incident?.status,
          timestamp: new Date().toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/v1/emergency/incidents/:id/history
 * View status history audit trail
 */
emergencyRouter.get(
  '/incidents/:id/history',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const history = await emergencyRepository.getStatusHistory(id);
      if (!history) {
        return next(new AppError(`Distress incident with ID '${id}' not found.`, 404, 'NOT_FOUND'));
      }

      res.status(200).json({
        success: true,
        data: {
          incident_id: id,
          status_history: history,
          total_transitions: history.length
        },
        meta: {
          timestamp: new Date().toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
