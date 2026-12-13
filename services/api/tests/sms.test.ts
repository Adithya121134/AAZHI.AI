import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import crypto from 'crypto';
import { app } from '../src/app.js';
import { smsRepository } from '../src/repositories/sms.repository.js';
import { emergencyRepository } from '../src/repositories/emergency.repository.js';
import {
  MockSmsProvider,
  DisabledSmsAdapter,
  setSmsProvider,
} from '../src/services/sms/sms.provider.js';
import { smsService } from '../src/services/sms/sms.service.js';

describe('Phase 14: Bidirectional SMS Communication & Webhook MVP', () => {
  const TEST_SECRET = 'unit-test-hmac-webhook-secret-998877';
  let mockProvider: MockSmsProvider;
  let adminToken: string;
  let authorityToken: string;
  let fishermanToken: string;

  function createSignature(payload: string, secret = TEST_SECRET): string {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(payload);
    return hmac.digest('hex');
  }

  const tokenCache: Record<string, string> = {};

  async function getSessionToken(email: string): Promise<string> {
    if (tokenCache[email]) return tokenCache[email];
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    tokenCache[email] = res.body.data.token;
    return tokenCache[email];
  }

  before(async () => {
    // Pre-cache tokens for RBAC tests
    adminToken = await getSessionToken('admin@aazhi.gov.in');
    authorityToken = await getSessionToken('authority@aazhi.gov.in');
    fishermanToken = await getSessionToken('fisherman@aazhi.gov.in');
  });

  beforeEach(() => {
    mockProvider = new MockSmsProvider(TEST_SECRET);
    setSmsProvider(mockProvider);
    smsRepository.clearForTesting();
  });

  describe('1. Provider-Not-Configured & Adapter Behavior', () => {
    it('should return NOT_CONFIGURED when using DisabledSmsAdapter', async () => {
      const disabledAdapter = new DisabledSmsAdapter();
      setSmsProvider(disabledAdapter);

      const sendRes = await smsService.sendOutbound({
        to: '+919842109876',
        body: 'Test dispatch with disabled provider',
      });

      assert.strictEqual(sendRes.success, false);
      assert.strictEqual(sendRes.status, 'NOT_CONFIGURED');
      assert.ok(sendRes.error?.includes('NOT_CONFIGURED'));
      assert.strictEqual(sendRes.record.status, 'NOT_CONFIGURED');
    });

    it('should accurately report gateway status via GET /api/v1/sms/status', async () => {
      const disabledAdapter = new DisabledSmsAdapter();
      setSmsProvider(disabledAdapter);

      const res = await request(app).get('/api/v1/sms/status');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.configured, false);
      assert.strictEqual(res.body.data.gateway_status, 'NOT_CONFIGURED');
      assert.strictEqual(res.body.data.provider, 'none');
      // Verify no secrets or API keys are leaked in status response
      assert.strictEqual(res.body.data.apiKey, undefined);
      assert.strictEqual(res.body.data.webhookSecret, undefined);
    });
  });

  describe('2. Inbound Webhook Signature Verification', () => {
    it('should reject inbound webhook with invalid signature with 401', async () => {
      const payload = {
        from: '+919842109876',
        to: 'AAZHI_GOV',
        body: 'HELP',
        messageId: 'EVT-TEST-001',
      };
      const rawBody = JSON.stringify(payload);

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', 'invalid-hex-signature-value')
        .send(payload);

      assert.strictEqual(res.status, 401);
      assert.ok(res.body.error?.message.includes('Invalid SMS webhook signature'));
    });

    it('should reject inbound webhook without signature with 401', async () => {
      const payload = {
        from: '+919842109876',
        to: 'AAZHI_GOV',
        body: 'HELP',
        messageId: 'EVT-TEST-002',
      };

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .send(payload);

      assert.strictEqual(res.status, 401);
    });

    it('should accept inbound webhook with valid HMAC signature with 200', async () => {
      const payload = {
        from: '+919842109876',
        to: 'AAZHI_GOV',
        body: 'HELP',
        messageId: 'EVT-TEST-003',
      };
      const rawBody = JSON.stringify(payload);
      const signature = createSignature(rawBody, TEST_SECRET);

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.status, 'PROCESSED');
      assert.strictEqual(res.body.data.command, 'HELP');
      assert.ok(res.body.data.responseText.includes('AAZHI Marine SOS commands'));
    });
  });

  describe('3. Replay Protection & Deduplication', () => {
    it('should ignore duplicate inbound webhook events with identical messageId', async () => {
      const payload = {
        from: '+919842109876',
        to: 'AAZHI_GOV',
        body: 'HELP',
        messageId: 'EVT-REPLAY-DUP-1',
      };
      const rawBody = JSON.stringify(payload);
      const signature = createSignature(rawBody, TEST_SECRET);

      // First delivery
      const res1 = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);
      assert.strictEqual(res1.status, 200);
      assert.strictEqual(res1.body.data.status, 'PROCESSED');

      // Duplicate delivery attempt (e.g. telecom retry / replay attack)
      const res2 = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);
      assert.strictEqual(res2.status, 200);
      assert.strictEqual(res2.body.data.status, 'DUPLICATE_IGNORED');
      assert.strictEqual(res2.body.data.responseText, null);
    });
  });

  describe('4. Supported & Unsupported Inbound Commands', () => {
    it('should handle HELP command and respond with instructions', async () => {
      const payload = {
        from: '+919842109876',
        to: 'AAZHI_GOV',
        body: 'HELP',
        messageId: 'EVT-CMD-HELP-1',
      };
      const signature = createSignature(JSON.stringify(payload));

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.command, 'HELP');
      assert.ok(res.body.data.responseText.includes('DISTRESS <details>'));
    });

    it('should handle UNKNOWN command and guide user to HELP', async () => {
      const payload = {
        from: '+919842109876',
        to: 'AAZHI_GOV',
        body: 'WEATHER_CHECK please',
        messageId: 'EVT-CMD-UNKNOWN-1',
      };
      const signature = createSignature(JSON.stringify(payload));

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.command, 'UNKNOWN');
      assert.ok(res.body.data.responseText.includes('Unrecognized command'));
    });
  });

  describe('5. Authorized vs Unauthorized Incident Status Queries', () => {
    it('should return full status when queried by the reporting vessel phone', async () => {
      // INC-20261020-001 has reporter_contact = '+91-9842109876'
      const payload = {
        from: '+91-9842109876',
        to: 'AAZHI_GOV',
        body: 'STATUS INC-20261020-001',
        messageId: 'EVT-STAT-AUTH-1',
      };
      const signature = createSignature(JSON.stringify(payload));

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.command, 'STATUS');
      // Verified authorized reporter receives full details
      assert.ok(res.body.data.responseText.includes('RESPONDING'));
      assert.ok(res.body.data.responseText.includes('ENGINE_FAILURE'));
    });

    it('should return restricted status without private data when queried by stranger', async () => {
      const payload = {
        from: '+91-9999988888', // Not the reporter
        to: 'AAZHI_GOV',
        body: 'STATUS INC-20261020-001',
        messageId: 'EVT-STAT-UNAUTH-1',
      };
      const signature = createSignature(JSON.stringify(payload));

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.data.responseText.includes('Status is RESPONDING'));
      assert.ok(res.body.data.responseText.includes('Private details restricted'));
    });

    it('should inform when incident ID does not exist', async () => {
      const payload = {
        from: '+91-9842109876',
        to: 'AAZHI_GOV',
        body: 'STATUS INC-99999999-999',
        messageId: 'EVT-STAT-NONEXIST-1',
      };
      const signature = createSignature(JSON.stringify(payload));

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.data.responseText.includes('not found'));
    });
  });

  describe('6. Inbound DISTRESS SOS Incident Creation & Unknown Location Integrity', () => {
    it('should create emergency incident with unknown location from SMS SOS', async () => {
      const payload = {
        from: '+91-9876543210',
        to: 'AAZHI_GOV',
        body: 'DISTRESS Inboard trawler engine breakdown 7 NM off Rameswaram 3 crew onboard',
        messageId: 'EVT-DISTRESS-001',
      };
      const signature = createSignature(JSON.stringify(payload));

      const res = await request(app)
        .post('/api/v1/sms/webhook')
        .set('x-sms-signature', signature)
        .send(payload);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.command, 'DISTRESS');
      const incId = res.body.data.incidentId;
      assert.ok(incId && incId.startsWith('INC-'));

      // Verify created incident in authoritative registry
      const createdInc = await emergencyRepository.findById(incId);
      assert.ok(createdInc);
      assert.strictEqual(createdInc.status, 'REPORTED');
      assert.strictEqual(createdInc.severity, 'CRITICAL');
      assert.strictEqual(createdInc.incident_type, 'ENGINE_FAILURE');
      // Crucial: Coordinates marked unknown honestly, not invented!
      assert.strictEqual(createdInc.is_location_unknown, true);
      assert.strictEqual(createdInc.latitude, null);
      assert.strictEqual(createdInc.longitude, null);
      assert.strictEqual(createdInc.communication_method, 'CELLULAR_SMS');
      assert.strictEqual(createdInc.reporter_contact, '+919876543210');

      // Verify automated acknowledgement sent to reporter
      assert.ok(res.body.data.responseText.includes('AAZHI SOS RECEIVED'));
      assert.ok(res.body.data.responseText.includes(incId));
    });
  });

  describe('7. Outbound Failures, Bounded Retries & Delivery Status', () => {
    it('should retry transient failures up to maximum bounded attempts', async () => {
      mockProvider.shouldFailTransient = true;
      mockProvider.failCountBeforeSuccess = 1; // Fails 1st, succeeds 2nd

      const result = await smsService.sendOutbound({
        to: '+919842109876',
        body: 'Transient retry test message',
      });

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.status, 'SENT');
      assert.strictEqual(result.record.retry_count, 1);
    });

    it('should immediately fail permanent errors without infinite retry loops', async () => {
      mockProvider.shouldFailPermanent = true;

      const result = await smsService.sendOutbound({
        to: '+910000000000',
        body: 'Permanent failure test message',
      });

      assert.strictEqual(result.success, false);
      assert.strictEqual(result.status, 'FAILED');
      assert.strictEqual(result.record.retry_count, 0);
      assert.ok(result.error?.includes('SIMULATED_PERMANENT_ERROR'));
    });
  });

  describe('8. Incident Persistence Independence from SMS Notification', () => {
    it('should preserve and persist distress incident even if SMS gateway is disabled', async () => {
      const disabledAdapter = new DisabledSmsAdapter();
      setSmsProvider(disabledAdapter);

      const incidentPayload = {
        incident_type: 'COLLISION',
        severity: 'HIGH',
        description: 'Minor collision near channel marker 4, hull intact',
        latitude: 9.28,
        longitude: 79.31,
        is_location_unknown: false,
        reporter_contact: '+91-9842109876',
      };

      const res = await request(app)
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${fishermanToken}`)
        .send(incidentPayload);

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.data.id.startsWith('INC-'));
      // Incident successfully persisted in registry despite disabled SMS
      const persisted = await emergencyRepository.findById(res.body.data.id);
      assert.ok(persisted);
      assert.strictEqual(persisted.incident_type, 'COLLISION');
    });
  });

  describe('9. RBAC & Contact Privacy Preservation', () => {
    it('should reject unauthenticated access to /api/v1/sms/messages with 401', async () => {
      const res = await request(app).get('/api/v1/sms/messages');
      assert.strictEqual(res.status, 401);
    });

    it('should reject FISHERMAN access to /api/v1/sms/messages with 403', async () => {
      const res = await request(app)
        .get('/api/v1/sms/messages')
        .set('Authorization', `Bearer ${fishermanToken}`);
      assert.strictEqual(res.status, 403);
    });

    it('should allow AUTHORITY to view messages with masked phone numbers', async () => {
      const res = await request(app)
        .get('/api/v1/sms/messages')
        .set('Authorization', `Bearer ${authorityToken}`);

      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.data.messages));
      assert.ok(res.body.data.messages.length > 0);
      const msg = res.body.data.messages[0];
      // Phone numbers masked for standard authority role
      if (msg.direction === 'OUTBOUND') {
        assert.ok(msg.recipient.includes('XXXXX'));
      }
    });

    it('should allow ADMIN to view unmasked phone numbers', async () => {
      const res = await request(app)
        .get('/api/v1/sms/messages')
        .set('Authorization', `Bearer ${adminToken}`);

      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.data.messages));
      const outbound = res.body.data.messages.find((m: any) => m.direction === 'OUTBOUND');
      if (outbound) {
        assert.ok(!outbound.recipient.includes('XXXXX'));
      }
    });

    it('should allow AUTHORITY to send outbound SMS via POST /api/v1/sms/send', async () => {
      const res = await request(app)
        .post('/api/v1/sms/send')
        .set('Authorization', `Bearer ${authorityToken}`)
        .send({
          to: '+919842109876',
          body: 'Coast Guard Mandapam: Please confirm vessel location.',
        });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data.status, 'SENT');
      assert.ok(res.body.data.recipient_masked.includes('XXXXX-9876'));
    });
  });
});
