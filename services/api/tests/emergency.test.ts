import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Emergency & Distress Management API (Phase 13)', () => {
  const request = supertest(app);

  const tokenCache: Record<string, string> = {};

  async function getSessionToken(email: string): Promise<string> {
    if (tokenCache[email]) return tokenCache[email];
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    tokenCache[email] = res.body.data.token;
    return tokenCache[email];
  }

  describe('POST /api/v1/emergency/incidents', () => {
    it('should allow authenticated fisherman to declare distress incident with valid coordinates', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${token}`)
        .send({
          incident_type: 'VESSEL_CAPSIZED',
          severity: 'CRITICAL',
          latitude: 9.35,
          longitude: 79.40,
          description: 'Boat taking on water after hitting submerged reef; 3 crew members wearing life jackets.',
          people_affected: 3,
          communication_method: 'VHF_RADIO',
          reporter_contact: '+91-9876543210'
        })
        .expect(201);

      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.data.id.startsWith('INC-'));
      assert.strictEqual(res.body.data.status, 'REPORTED');
      assert.strictEqual(res.body.data.incident_type, 'VESSEL_CAPSIZED');
      assert.strictEqual(res.body.data.severity, 'CRITICAL');
      assert.strictEqual(res.body.data.latitude, 9.35);
      assert.strictEqual(res.body.data.longitude, 79.40);
      assert.strictEqual(res.body.data.is_location_unknown, false);
      assert.ok(res.body.data.reported_at);
      // Contact is visible to the owner
      assert.strictEqual(res.body.data.reporter_contact, '+91-9876543210');
      assert.strictEqual(res.body.data.reporter_masked, '+91-XXXXX-3210');
      // Dispatch metadata displays NOT_CONFIGURED
      assert.strictEqual(res.body.meta.notification_dispatch.sms_gateway, 'NOT_CONFIGURED');
    });

    it('should support unknown location without inventing fabricated coordinates', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${token}`)
        .send({
          incident_type: 'MEDICAL_EMERGENCY',
          severity: 'HIGH',
          is_location_unknown: true,
          location_description: 'Approx 10 NM West of Dhanushkodi, heavy fog and GPS failure',
          description: 'Diving decompression sickness; oxygen required immediately.',
          people_affected: 1
        })
        .expect(201);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.is_location_unknown, true);
      assert.strictEqual(res.body.data.latitude, null);
      assert.strictEqual(res.body.data.longitude, null);
      assert.ok(res.body.data.location_description.includes('Dhanushkodi'));
    });

    it('should reject invalid coordinates with 400 INVALID_COORDINATES', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${token}`)
        .send({
          incident_type: 'ENGINE_FAILURE',
          severity: 'MODERATE',
          latitude: 120.5, // Invalid lat > 90
          longitude: 79.2,
          description: 'Engine stalled.'
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_COORDINATES');
    });

    it('should reject missing description with 400 INVALID_INPUT', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${token}`)
        .send({
          incident_type: 'ENGINE_FAILURE',
          severity: 'MODERATE',
          description: ''
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_INPUT');
    });

    it('should prevent duplicate submission with idempotency key', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const idempotencyKey = `idem_${Date.now()}_test`;

      const res1 = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${token}`)
        .set('X-Idempotency-Key', idempotencyKey)
        .send({
          incident_type: 'COLLISION',
          severity: 'HIGH',
          description: 'Grazed by cargo barge; hull integrity compromised.',
          latitude: 9.25,
          longitude: 79.15
        })
        .expect(201);

      const res2 = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${token}`)
        .set('X-Idempotency-Key', idempotencyKey)
        .send({
          incident_type: 'COLLISION',
          severity: 'HIGH',
          description: 'Grazed by cargo barge; hull integrity compromised.',
          latitude: 9.25,
          longitude: 79.15
        })
        .expect(200); // 200 OK for idempotent duplicate

      assert.strictEqual(res2.body.data.id, res1.body.data.id);
      assert.strictEqual(res2.body.meta.is_duplicate, true);
    });

    it('should reject unauthenticated request with 401 UNAUTHENTICATED', async () => {
      const res = await request
        .post('/api/v1/emergency/incidents')
        .send({
          incident_type: 'VESSEL_CAPSIZED',
          severity: 'CRITICAL',
          description: 'Emergency without login.'
        })
        .expect(401);

      assert.strictEqual(res.body.success, false);
    });
  });

  describe('GET /api/v1/emergency/incidents', () => {
    it('should list incidents with pagination and privacy masking for regular users', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .get('/api/v1/emergency/incidents?limit=10')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.incidents));
      assert.ok(res.body.data.pagination.total >= 2);

      // Check privacy masking on other users' incidents
      const foreignIncident = res.body.data.incidents.find((i: any) => i.id === 'INC-20261020-001');
      if (foreignIncident) {
        assert.strictEqual(foreignIncident.reporter_contact, undefined, 'Private contact should be redacted for non-owner');
        assert.ok(foreignIncident.reporter_masked, 'Masked contact should be present');
      }
    });

    it('should allow AUTHORITY to view full unmasked reporter contacts', async () => {
      const authorityToken = await getSessionToken('authority@aazhi.gov.in');
      const res = await request
        .get('/api/v1/emergency/incidents?limit=5')
        .set('Authorization', `Bearer ${authorityToken}`)
        .expect(200);

      assert.strictEqual(res.body.success, true);
      const inc = res.body.data.incidents.find((i: any) => i.id === 'INC-20261020-001');
      assert.ok(inc);
      assert.ok(inc.reporter_contact, 'Authority must see full contact for rescue coordination');
    });
  });

  describe('PATCH /api/v1/emergency/incidents/:id/status (Lifecycle Transitions)', () => {
    it('should allow AUTHORITY to transition REPORTED -> ACKNOWLEDGED -> RESPONDING', async () => {
      const authorityToken = await getSessionToken('authority@aazhi.gov.in');

      // 1. Acknowledge INC-20261020-002 (currently REPORTED)
      const res1 = await request
        .patch('/api/v1/emergency/incidents/INC-20261020-002/status')
        .set('Authorization', `Bearer ${authorityToken}`)
        .send({
          status: 'ACKNOWLEDGED',
          notes: 'Coast Guard Station Mandapam acknowledged distress alert.'
        })
        .expect(200);

      assert.strictEqual(res1.body.data.status, 'ACKNOWLEDGED');

      // 2. Respond
      const res2 = await request
        .patch('/api/v1/emergency/incidents/INC-20261020-002/status')
        .set('Authorization', `Bearer ${authorityToken}`)
        .send({
          status: 'RESPONDING',
          notes: 'Fast Patrol Vessel deployed to search sector.'
        })
        .expect(200);

      assert.strictEqual(res2.body.data.status, 'RESPONDING');
    });

    it('should reject unauthorized status update by FISHERMAN with 403', async () => {
      const fishermanToken = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .patch('/api/v1/emergency/incidents/INC-20261020-001/status')
        .set('Authorization', `Bearer ${fishermanToken}`)
        .send({
          status: 'RESOLVED',
          notes: 'Trying to self-resolve.'
        })
        .expect(403);

      assert.strictEqual(res.body.success, false);
    });

    it('should reject invalid transition (e.g. REPORTED -> RESOLVED) with 400', async () => {
      // Create a fresh incident in REPORTED state
      const fishToken = await getSessionToken('fisherman@aazhi.gov.in');
      const createRes = await request
        .post('/api/v1/emergency/incidents')
        .set('Authorization', `Bearer ${fishToken}`)
        .send({
          incident_type: 'OTHER',
          severity: 'LOW',
          description: 'Lost trailing net in shallow water.'
        })
        .expect(201);

      const incidentId = createRes.body.data.id;
      const authorityToken = await getSessionToken('authority@aazhi.gov.in');

      // Attempt invalid transition directly to RESOLVED without ACK/RESPOND
      const res = await request
        .patch(`/api/v1/emergency/incidents/${incidentId}/status`)
        .set('Authorization', `Bearer ${authorityToken}`)
        .send({
          status: 'RESOLVED',
          notes: 'Direct resolution not allowed.'
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.ok(res.body.error.message.includes('Invalid transition'));
    });

    it('should retrieve status history audit trail for an incident', async () => {
      const token = await getSessionToken('authority@aazhi.gov.in');
      const res = await request
        .get('/api/v1/emergency/incidents/INC-20261020-001/history')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.status_history));
      assert.ok(res.body.data.status_history.length >= 3);
      assert.strictEqual(res.body.data.status_history[0].status, 'REPORTED');
    });
  });
});
