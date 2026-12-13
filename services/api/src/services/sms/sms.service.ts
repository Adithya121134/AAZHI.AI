import { logger } from '../../observability/logger.js';
import { auditRepository } from '../../repositories/audit.repository.js';
import {
  smsRepository,
  SmsMessageRecord,
  SmsStatus,
  SmsCommand,
} from '../../repositories/sms.repository.js';
import {
  emergencyRepository,
  DistressIncidentRecord,
  IncidentType,
} from '../../repositories/emergency.repository.js';
import { getSmsProvider, ISmsProvider } from './sms.provider.js';
import { AppError } from '../../middleware/error.middleware.js';

export interface InboundWebhookInput {
  rawBody: string;
  signature: string;
  timestamp?: string;
  from: string;
  to: string;
  body: string;
  messageId?: string;
}

export interface InboundProcessingResult {
  status: 'PROCESSED' | 'DUPLICATE_IGNORED';
  command: SmsCommand;
  responseText: string | null;
  incidentId?: string;
  inboundRecordId?: string;
}

export interface OutboundSendResult {
  success: boolean;
  status: SmsStatus;
  record: SmsMessageRecord;
  error?: string;
}

export class SmsService {
  private maxRetries = 2; // Maximum 2 retries (total 3 attempts) for transient failures

  /**
   * Outbound SMS Dispatch with bounded retries and provider status tracking
   */
  async sendOutbound(options: {
    to: string;
    body: string;
    incidentId?: string;
    idempotencyKey?: string;
    providerOverride?: ISmsProvider;
  }): Promise<OutboundSendResult> {
    const { to, body, incidentId, idempotencyKey, providerOverride } = options;
    const provider = providerOverride || getSmsProvider();

    // 1. Initial SMS persistence
    const { message: record, isDuplicate } = await smsRepository.create({
      direction: 'OUTBOUND',
      sender: 'AAZHI_GOV',
      recipient: to,
      message_body: body,
      incident_id: incidentId,
      idempotency_key: idempotencyKey,
      status: provider.isConfigured() ? 'QUEUED' : 'NOT_CONFIGURED',
      error_message: provider.isConfigured()
        ? undefined
        : 'SMS provider is NOT_CONFIGURED. Dispatch recorded in local audit registry.',
    });

    if (isDuplicate) {
      logger.info(`[SmsService] Outbound SMS resolved via idempotency key: ${record.id}`);
      return { success: record.status === 'SENT', status: record.status, record };
    }

    // 2. Check if provider is configured
    if (!provider.isConfigured()) {
      logger.warn(`[SmsService] Outbound SMS ${record.id} skipped: Provider NOT_CONFIGURED.`);
      await auditRepository.record({
        action: 'SMS_DISPATCH_NOT_CONFIGURED',
        actor: 'system',
        role: 'SYSTEM',
        resource_id: record.id,
        details: {
          recipient_masked: record.recipient_masked,
          incident_id: incidentId,
          reason: 'NO_ACTIVE_TELECOM_GATEWAY',
        },
      });
      return {
        success: false,
        status: 'NOT_CONFIGURED',
        record,
        error: 'SMS provider is NOT_CONFIGURED.',
      };
    }

    // 3. Attempt transmission with bounded retries for transient errors
    let attempt = 0;
    let lastError: string | undefined;

    while (attempt <= this.maxRetries) {
      attempt += 1;
      const sendResult = await provider.send(record.recipient, body, incidentId);

      if (sendResult.status === 'SENT') {
        const updated = await smsRepository.updateStatus(
          record.id,
          'SENT',
          sendResult.providerMessageId,
          undefined,
          attempt - 1
        );
        await auditRepository.record({
          action: 'SMS_DISPATCH_SENT',
          actor: 'system',
          role: 'SYSTEM',
          resource_id: record.id,
          details: {
            provider_id: sendResult.providerMessageId,
            recipient_masked: record.recipient_masked,
            incident_id: incidentId,
          },
        });
        return { success: true, status: 'SENT', record: updated! };
      }

      lastError = sendResult.error || 'Provider rejected message';

      // Never retry permanent errors
      if (sendResult.isPermanentError) {
        logger.warn(`[SmsService] Permanent SMS delivery failure for ${record.id}: ${lastError}`);
        break;
      }

      logger.warn(`[SmsService] Transient SMS delivery failure for ${record.id} (attempt ${attempt}): ${lastError}`);
    }

    // Failed after bounded retries
    const failedRecord = await smsRepository.updateStatus(
      record.id,
      'FAILED',
      undefined,
      lastError,
      attempt - 1
    );

    await auditRepository.record({
      action: 'SMS_DISPATCH_FAILED',
      actor: 'system',
      role: 'SYSTEM',
      resource_id: record.id,
      details: {
        recipient_masked: record.recipient_masked,
        incident_id: incidentId,
        attempts: attempt,
        error: lastError,
      },
    });

    return {
      success: false,
      status: 'FAILED',
      record: failedRecord!,
      error: lastError,
    };
  }

  /**
   * Secure Inbound Webhook Processing
   */
  async handleInboundWebhook(
    input: InboundWebhookInput,
    providerOverride?: ISmsProvider
  ): Promise<InboundProcessingResult> {
    const { rawBody, signature, timestamp, from, to, body, messageId } = input;
    const provider = providerOverride || getSmsProvider();

    // 1. Signature Verification
    const isSignatureValid = provider.verifyWebhookSignature(signature, rawBody, timestamp);
    if (!isSignatureValid) {
      logger.warn(`[SmsService] Webhook signature verification failed for incoming message.`);
      throw new AppError('Invalid SMS webhook signature.', 401, 'INVALID_SIGNATURE');
    }

    // 2. Message Size Constraints
    if (!body || body.length > 500) {
      throw new AppError(
        'SMS message body exceeds maximum allowable length of 500 characters.',
        400,
        'MESSAGE_TOO_LARGE'
      );
    }

    // 3. Replay Protection & Deduplication
    if (messageId && smsRepository.isEventDuplicate(messageId)) {
      logger.info(`[SmsService] Duplicate webhook event ignored for messageId: ${messageId}`);
      return {
        status: 'DUPLICATE_IGNORED',
        command: 'UNKNOWN',
        responseText: null,
      };
    }
    if (messageId) {
      smsRepository.recordProcessedEvent(messageId);
    }

    // 4. Normalize and Parse Command
    const trimmedBody = body.trim();
    const normalizedSender = smsRepository.normalizePhone(from);
    const { command, args } = this.parseCommand(trimmedBody);

    // 5. Execute Command
    let responseText = '';
    let associatedIncidentId: string | undefined;

    switch (command) {
      case 'HELP': {
        responseText =
          'AAZHI Marine SOS commands: DISTRESS <details> to declare emergency. STATUS <incident-id> to check status. HELP for instructions.';
        break;
      }

      case 'STATUS': {
        const queryId = (args[0] || '').toUpperCase().trim();
        if (!queryId || !queryId.startsWith('INC-')) {
          responseText = 'AAZHI: Invalid incident ID format. Usage: STATUS INC-YYYYMMDD-XXX';
          break;
        }

        const incident = await emergencyRepository.findById(queryId);
        if (!incident) {
          responseText = `AAZHI: Incident ${queryId} not found in authoritative registry.`;
          break;
        }

        associatedIncidentId = incident.id;
        // Authorization check: Does the sender own this incident or match its contact?
        const isReporter =
          incident.reporter_contact &&
          smsRepository.normalizePhone(incident.reporter_contact) === normalizedSender;

        if (isReporter) {
          responseText = `AAZHI INCIDENT ${incident.id}: ${incident.status}. Type: ${incident.incident_type}. Severity: ${incident.severity}. Reported: ${incident.reported_at}.`;
        } else {
          // Safe public status without exposing private coordinates, names or contact details
          responseText = `AAZHI INCIDENT ${incident.id}: Status is ${incident.status}. Private details restricted to reporting vessel or authorized authorities.`;
        }
        break;
      }

      case 'DISTRESS': {
        const details = args.join(' ').trim();
        if (!details) {
          responseText = 'AAZHI: Distress details missing. Please reply: DISTRESS <nature of emergency / souls affected>.';
          break;
        }

        // Categorize incident type based on distress keywords
        const lower = details.toLowerCase();
        let incType: IncidentType = 'OTHER';
        if (lower.includes('capsiz') || lower.includes('overturn') || lower.includes('sinking')) {
          incType = 'VESSEL_CAPSIZED';
        } else if (lower.includes('engine') || lower.includes('propeller') || lower.includes('breakdown')) {
          incType = 'ENGINE_FAILURE';
        } else if (lower.includes('medical') || lower.includes('trauma') || lower.includes('injured')) {
          incType = 'MEDICAL_EMERGENCY';
        } else if (lower.includes('overboard') || lower.includes('lost crew')) {
          incType = 'MAN_OVERBOARD';
        } else if (lower.includes('collision') || lower.includes('hit')) {
          incType = 'COLLISION';
        }

        // Create authoritative incident record
        // Coordinates: marked unknown honestly rather than fabricating arbitrary coordinates!
        const createResult = await emergencyRepository.create({
          incident_type: incType,
          severity: 'CRITICAL',
          description: details,
          is_location_unknown: true,
          location_description: 'Reported via bidirectional cellular SMS. Location unverified - GPS coordinates pending.',
          reporter_id: `sms_${normalizedSender.replace(/\D/g, '')}`,
          reporter_role: 'FISHERMAN',
          reporter_contact: normalizedSender,
          communication_method: 'CELLULAR_SMS',
          idempotency_key: messageId ? `SMS-INC-${messageId}` : undefined,
        });

        associatedIncidentId = createResult.incident.id;
        responseText = `AAZHI SOS RECEIVED: Incident ${createResult.incident.id} logged (${createResult.incident.status}). Search & Rescue notified. Maintain VHF Ch 16.`;
        break;
      }

      case 'UNKNOWN':
      default: {
        responseText = 'AAZHI: Unrecognized command. Reply HELP for instructions or DISTRESS <details> for emergency.';
        break;
      }
    }

    // 6. Record Inbound SMS
    const { message: inboundRecord } = await smsRepository.create({
      provider_id: messageId,
      direction: 'INBOUND',
      sender: from,
      recipient: to,
      message_body: body,
      command,
      status: 'DELIVERED',
      incident_id: associatedIncidentId,
    });

    // 7. Send Outbound Response if response text exists
    if (responseText) {
      await this.sendOutbound({
        to: from,
        body: responseText,
        incidentId: associatedIncidentId,
        idempotencyKey: messageId ? `SMS-RESP-${messageId}` : undefined,
        providerOverride: provider,
      });
    }

    // 8. Audit Log
    await auditRepository.record({
      action: 'SMS_INBOUND_COMMAND_PROCESSED',
      actor: normalizedSender,
      role: 'SMS_GATEWAY',
      resource_id: inboundRecord.id,
      details: {
        command,
        sender_masked: inboundRecord.sender_masked,
        incident_id: associatedIncidentId,
      },
    });

    return {
      status: 'PROCESSED',
      command,
      responseText,
      incidentId: associatedIncidentId,
      inboundRecordId: inboundRecord.id,
    };
  }

  /**
   * Incident Notification Helper
   * Safely attempts SMS notification when an incident is created or updated.
   * Persistence of incident is ALWAYS independent of SMS notification success.
   */
  async notifyIncidentChange(incident: DistressIncidentRecord): Promise<void> {
    if (!incident.reporter_contact) return;

    const message = `AAZHI ALERT: Incident ${incident.id} status is now ${incident.status}. Type: ${incident.incident_type}. Stay safe.`;
    try {
      await this.sendOutbound({
        to: incident.reporter_contact,
        body: message,
        incidentId: incident.id,
        idempotencyKey: `INC-STATUS-${incident.id}-${incident.status}`,
      });
    } catch (err) {
      logger.warn(`[SmsService] Incident notification failed for ${incident.id}, persistence unaffected.`, { err });
    }
  }

  private parseCommand(text: string): { command: SmsCommand; args: string[] } {
    const parts = text.trim().split(/\s+/);
    if (!parts.length || !parts[0]) {
      return { command: 'UNKNOWN', args: [] };
    }

    const firstWord = parts[0].toUpperCase();
    if (firstWord === 'HELP') {
      return { command: 'HELP', args: parts.slice(1) };
    }
    if (firstWord === 'STATUS') {
      return { command: 'STATUS', args: parts.slice(1) };
    }
    if (firstWord === 'DISTRESS' || firstWord === 'SOS' || firstWord === 'MAYDAY') {
      return { command: 'DISTRESS', args: parts.slice(1) };
    }

    return { command: 'UNKNOWN', args: parts };
  }
}

export const smsService = new SmsService();
