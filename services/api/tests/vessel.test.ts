import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Vessel Behaviour Intelligence API (Phase 7)', () => {
  const request = supertest(app);

  async function getSessionToken(email: string): Promise<string> {
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    return res.body.data.token;
  }

  describe('GET /api/v1/vessels/status', () => {
    it('should return 200 with UNAVAILABLE live feed status and DEMO classification', async () => {
      const res = await request.get('/api/v1/vessels/status').expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.liveAisFeedStatus, 'UNAVAILABLE');
      assert.strictEqual(res.body.data.dataClassification, 'DEMO');
      assert.ok(Array.isArray(res.body.data.limitations));
      assert.ok(res.body.data.limitations.length >= 3);
      assert.ok(res.body.meta.disclaimer.includes('do not prove fishing activity'));
    });
  });

  describe('GET /api/v1/vessels/tracks', () => {
    it('should return tracks with masked vessel IDs for unauthenticated requests', async () => {
      const res = await request.get('/api/v1/vessels/tracks').expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.tracks));
      assert.ok(res.body.data.tracks.length >= 1);
      assert.strictEqual(res.body.data.isPrivilegedView, false);

      const track = res.body.data.tracks[0];
      assert.ok(track.vesselIdMasked, 'Track must contain vesselIdMasked');
      assert.ok(track.vesselId.includes('*'), 'Unauthenticated vesselId must be masked');
      assert.ok(Array.isArray(track.positions));
      assert.ok(track.kinematics, 'Track must have kinematic metrics');
      assert.ok(typeof track.kinematics.averageSpeedKnots === 'number');
    });

    it('should allow privileged ADMIN to view unmasked vessel IDs', async () => {
      const adminToken = await getSessionToken('admin@aazhi.gov.in');
      const res = await request
        .get('/api/v1/vessels/tracks')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.isPrivilegedView, true);
      const track = res.body.data.tracks[0];
      assert.ok(!track.vesselId.includes('****'), 'Admin should view raw vessel ID');
    });

    it('should filter tracks by spatial bounds', async () => {
      const res = await request
        .get('/api/v1/vessels/tracks?minLat=9.0&maxLat=9.5&minLon=79.0&maxLon=79.5')
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.tracks));
      for (const track of res.body.data.tracks) {
        assert.ok(track.minLat <= 9.5 && track.maxLat >= 9.0);
        assert.ok(track.minLon <= 79.5 && track.maxLon >= 79.0);
      }
    });

    it('should return 400 for inverted latitude bounds', async () => {
      const res = await request
        .get('/api/v1/vessels/tracks?minLat=10.0&maxLat=8.0')
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_BOUNDS');
    });

    it('should return 400 for invalid coordinate numbers', async () => {
      const res = await request
        .get('/api/v1/vessels/tracks?minLat=not-a-number')
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_QUERY_PARAM');
    });
  });

  describe('GET /api/v1/vessels/events', () => {
    it('should return behaviour events with evidence and limitations', async () => {
      const res = await request.get('/api/v1/vessels/events').expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.events));
      assert.ok(res.body.data.events.length >= 1);

      const event = res.body.data.events[0];
      assert.ok(event.eventId);
      assert.ok(event.eventType);
      assert.ok(event.vesselIdMasked);
      assert.ok(event.centroid);
      assert.ok(event.evidence);
      assert.ok(event.detectionRule);
      assert.ok(event.limitations);
      assert.ok(event.scientificDisclaimer.includes('does not prove fishing'));
    });

    it('should filter events by eventType', async () => {
      const res = await request
        .get('/api/v1/vessels/events?eventType=SLOW_DWELL_CLUSTER')
        .expect(200);

      assert.strictEqual(res.body.success, true);
      for (const event of res.body.data.events) {
        assert.strictEqual(event.eventType, 'SLOW_DWELL_CLUSTER');
      }
    });
  });

  describe('GET /api/v1/vessels/density', () => {
    it('should return aggregated spatial density grid cells', async () => {
      const res = await request
        .get('/api/v1/vessels/density?minLat=8.0&maxLat=10.5&minLon=78.0&maxLon=80.5&cellSize=0.1')
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.cells));
      assert.ok(res.body.data.cells.length >= 1);
      assert.ok(typeof res.body.data.totalObservations === 'number');
      assert.ok(res.body.data.totalObservations >= 1);
      assert.strictEqual(res.body.data.resolutionDegrees, 0.1);
    });
  });

  describe('POST /api/v1/vessels/positions/ingest', () => {
    it('should reject unauthenticated ingest requests with 401', async () => {
      const res = await request
        .post('/api/v1/vessels/positions/ingest')
        .send({ positions: [] })
        .expect(401);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'UNAUTHENTICATED');
    });

    it('should reject FISHERMAN role with 403 Forbidden', async () => {
      const token = await getSessionToken('fisherman@aazhi.gov.in');
      const res = await request
        .post('/api/v1/vessels/positions/ingest')
        .set('Authorization', `Bearer ${token}`)
        .send({ positions: [] })
        .expect(403);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    });

    it('should reject invalid coordinates with 400', async () => {
      const adminToken = await getSessionToken('admin@aazhi.gov.in');
      const res = await request
        .post('/api/v1/vessels/positions/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          positions: [
            {
              vesselId: 'IND-TEST-01',
              latitude: 120.0, // Invalid latitude > 90
              longitude: 79.2,
              timestamp: new Date().toISOString(),
              sog: 4.5
            }
          ]
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_POSITION_DATA');
    });

    it('should ingest valid positions for ADMIN role with 201 Created', async () => {
      const adminToken = await getSessionToken('admin@aazhi.gov.in');
      const now = new Date().toISOString();
      const res = await request
        .post('/api/v1/vessels/positions/ingest')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          positions: [
            {
              vesselId: 'IND-TN-99-TEST',
              latitude: 9.35,
              longitude: 79.15,
              timestamp: now,
              sog: 3.2,
              cog: 180.0,
              heading: 182.0,
              source: 'DEMO_TEST_INGEST'
            }
          ]
        })
        .expect(201);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.status, 'PROCESSED');
      assert.strictEqual(res.body.data.ingestedCount, 1);
    });
  });
});
