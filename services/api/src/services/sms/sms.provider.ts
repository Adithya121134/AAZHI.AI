import crypto from 'crypto';
import { logger } from '../../observability/logger.js';
import { config } from '../../config/index.js';

export interface SmsSendResult {
  providerMessageId?: string;
  status: 'SENT' | 'QUEUED' | 'NOT_CONFIGURED' | 'FAILED';
  error?: string;
  isPermanentError?: boolean;
}

export interface ISmsProvider {
  readonly name: string;
  isConfigured(): boolean;
  send(to: string, body: string, correlationId?: string): Promise<SmsSendResult>;
  verifyWebhookSignature(signature: string, rawBody: string, timestamp?: string): boolean;
}

/**
 * DisabledSmsAdapter
 * Active by default when no real SMS provider credentials or gateway are configured.
 * Strictly adheres to emergency truth-in-advertising: never simulates or fabricates transmissions.
 */
export class DisabledSmsAdapter implements ISmsProvider {
  readonly name = 'none';

  isConfigured(): boolean {
    return false;
  }

  async send(_to: string, _body: string, _correlationId?: string): Promise<SmsSendResult> {
    return {
      status: 'NOT_CONFIGURED',
      error: 'SMS provider is NOT_CONFIGURED. External telecom transmission is unavailable in local environment.',
      isPermanentError: true,
    };
  }

  verifyWebhookSignature(_signature: string, _rawBody: string, _timestamp?: string): boolean {
    // Disabled provider rejects all inbound webhooks
    return false;
  }
}

/**
 * MockSmsProvider
 * Explicitly labeled test/mock provider for unit tests and local simulation.
 * Never represents messages as real telecom SMS.
 */
export class MockSmsProvider implements ISmsProvider {
  readonly name = 'mock';
  public shouldFailTransient = false;
  public shouldFailPermanent = false;
  public failCountBeforeSuccess = 0;
  private attemptCount = 0;
  public sentMessages: Array<{ to: string; body: string; correlationId?: string; id: string }> = [];
  public webhookSecret: string;

  constructor(secret = 'test-sms-webhook-secret-key-12345') {
    this.webhookSecret = secret;
  }

  isConfigured(): boolean {
    return true;
  }

  async send(to: string, body: string, correlationId?: string): Promise<SmsSendResult> {
    this.attemptCount += 1;

    if (this.shouldFailPermanent) {
      return {
        status: 'FAILED',
        error: 'SIMULATED_PERMANENT_ERROR: Recipient unroutable or blocked MSISDN',
        isPermanentError: true,
      };
    }

    if (this.shouldFailTransient && this.attemptCount <= this.failCountBeforeSuccess) {
      return {
        status: 'FAILED',
        error: 'SIMULATED_TRANSIENT_ERROR: Gateway network timeout (retryable)',
        isPermanentError: false,
      };
    }

    const providerId = `MOCK-SMS-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    this.sentMessages.push({ to, body, correlationId, id: providerId });
    return {
      providerMessageId: providerId,
      status: 'SENT',
    };
  }

  verifyWebhookSignature(signature: string, rawBody: string, timestamp?: string): boolean {
    if (!signature || !this.webhookSecret) return false;
    try {
      const payloadToSign = timestamp ? `${timestamp}.${rawBody}` : rawBody;
      const hmac = crypto.createHmac('sha256', this.webhookSecret);
      hmac.update(payloadToSign);
      const expectedSignature = hmac.digest('hex');

      // Constant-time buffer comparison to prevent timing attacks
      const sigBuffer = Buffer.from(signature, 'utf8');
      const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
      if (sigBuffer.length !== expectedBuffer.length) {
        return false;
      }
      return crypto.timingSafeEqual(sigBuffer, expectedBuffer);
    } catch (err) {
      logger.error('[MockSmsProvider] Signature verification error', { err });
      return false;
    }
  }

  reset(): void {
    this.attemptCount = 0;
    this.failCountBeforeSuccess = 0;
    this.shouldFailTransient = false;
    this.shouldFailPermanent = false;
    this.sentMessages = [];
  }
}

let activeProvider: ISmsProvider | null = null;

export function getSmsProvider(forceProvider?: ISmsProvider): ISmsProvider {
  if (forceProvider) {
    activeProvider = forceProvider;
    return activeProvider;
  }

  if (activeProvider) {
    return activeProvider;
  }

  const providerName = (config.sms?.providerName || 'none').toLowerCase();

  if (providerName === 'mock' || process.env.NODE_ENV === 'test') {
    activeProvider = new MockSmsProvider(config.sms?.webhookSecret || 'test-sms-webhook-secret-key-12345');
    logger.info('[SmsProviderFactory] Initialized MockSmsProvider for test/simulation environment.');
  } else {
    activeProvider = new DisabledSmsAdapter();
    logger.info('[SmsProviderFactory] SMS Provider NOT_CONFIGURED. DisabledSmsAdapter active.');
  }

  return activeProvider;
}

export function setSmsProvider(provider: ISmsProvider): void {
  activeProvider = provider;
}
