import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../middleware/rbac.middleware.js';
import { AppError } from '../middleware/error.middleware.js';
import { smsRepository, SmsDirection, SmsStatus } from '../repositories/sms.repository.js';
import { smsService } from '../services/sms/sms.service.js';
import { getSmsProvider } from '../services/sms/sms.provider.js';
import { config } from '../config/index.js';

export const smsRouter: Router = Router();

/**
 * GET /api/v1/sms/status
 * Returns current SMS gateway configuration status without disclosing any secrets
 */
smsRouter.get('/status', (req: Request, res: Response) => {
  const provider = getSmsProvider();
  res.json({
    status: 'success',
    data: {
      provider: provider.name,
      configured: provider.isConfigured(),
      sms_fallback_enabled: config.features.smsFallback,
      gateway_status: provider.isConfigured() ? 'OPERATIONAL' : 'NOT_CONFIGURED',
      notice: provider.isConfigured()
        ? 'Active SMS gateway operational.'
        : 'External SMS gateway is NOT_CONFIGURED. Local persistence active.',
    },
  });
});

/**
 * POST /api/v1/sms/webhook
 * Inbound authenticated SMS webhook from external telecom / cellular provider
 */
smsRouter.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature =
      (req.headers['x-sms-signature'] as string) ||
      (req.headers['x-signature'] as string) ||
      '';
    const timestamp = (req.headers['x-sms-timestamp'] as string) || undefined;

    const { from, to, body, messageId } = req.body || {};

    if (!from || !body) {
      throw new AppError('Inbound SMS payload must include "from" and "body" fields.', 400, 'MALFORMED_PAYLOAD');
    }

    // Capture raw body for HMAC signature verification
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

    const result = await smsService.handleInboundWebhook({
      rawBody,
      signature,
      timestamp,
      from: String(from),
      to: String(to || 'AAZHI_GOV'),
      body: String(body),
      messageId: messageId ? String(messageId) : undefined,
    });

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/sms/send
 * Outbound manual SMS transmission (Restricted to AUTHORITY and ADMIN roles)
 */
smsRouter.post(
  '/send',
  requireAuth,
  requireRole('AUTHORITY', 'ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { to, body, incident_id } = req.body || {};

      if (!to || !body) {
        throw new AppError('Outbound SMS requires "to" recipient and "body" message content.', 400, 'VALIDATION_ERROR');
      }

      if (body.length > 500) {
        throw new AppError('Outbound SMS message exceeds maximum 500 character limit.', 400, 'MESSAGE_TOO_LARGE');
      }

      const idempotencyKey = (req.headers['x-idempotency-key'] as string) || undefined;

      const result = await smsService.sendOutbound({
        to: String(to),
        body: String(body),
        incidentId: incident_id ? String(incident_id) : undefined,
        idempotencyKey,
      });

      res.status(result.success ? 200 : 202).json({
        status: result.success ? 'success' : 'accepted',
        data: {
          sms_id: result.record.id,
          status: result.record.status,
          recipient_masked: result.record.recipient_masked,
          incident_id: result.record.incident_id,
          notice: result.status === 'NOT_CONFIGURED' ? 'SMS provider is NOT_CONFIGURED. Dispatch recorded locally.' : undefined,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/v1/sms/messages
 * List SMS message history with privacy masking and RBAC protection
 */
smsRouter.get(
  '/messages',
  requireAuth,
  requireRole('AUTHORITY', 'ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { direction, status, incident_id, limit, offset } = req.query;

      const filter: any = {};
      if (direction) filter.direction = direction as SmsDirection;
      if (status) filter.status = status as SmsStatus;
      if (incident_id) filter.incident_id = String(incident_id);
      if (limit) filter.limit = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 20));
      if (offset) filter.offset = Math.max(0, parseInt(String(offset), 10) || 0);

      const result = await smsRepository.findAll(filter);

      const userRole = req.user?.role || 'AUTHORITY';
      const sanitizedMessages = result.messages.map((msg) => {
        if (userRole === 'ADMIN') {
          return msg;
        }
        // Non-admin authorities receive masked phone numbers for privacy preservation
        return {
          ...msg,
          sender: msg.sender_masked,
          recipient: msg.recipient_masked,
        };
      });

      res.json({
        status: 'success',
        data: {
          messages: sanitizedMessages,
          total: result.total,
          limit: filter.limit || 20,
          offset: filter.offset || 0,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
