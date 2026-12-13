import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Risk-Aware Route Optimization API (Phase 12)', () => {
  const request = supertest(app);

  describe('POST /api/v1/marine/routes/plan', () => {
    it('should return 200 and ranked candidate routes between Mandapam and offshore zone', async () => {
      const res = await request
        .post('/api/v1/marine/routes/plan')
        .send({
          origin: { latitude: 9.28, longitude: 79.12, name: 'Mandapam Harbor' },
          destination: { latitude: 9.45, longitude: 79.35, name: 'Palk Bay Ground' },
          preference: 'LEAST_RISK',
          max_routes: 3
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.candidate_routes));
      assert.ok(res.body.candidate_routes.length >= 1);
      assert.ok(res.body.recommended_route_id);

      const topRoute = res.body.candidate_routes[0];
      assert.ok(topRoute.total_distance_km > 10.0);
      assert.ok(topRoute.composite_score > 0.0);
      assert.ok(topRoute.waypoints.length >= 2);
      assert.ok(topRoute.overall_safety_classification);
      // Safety rule: Never classify as "SAFE"
      assert.notStrictEqual(topRoute.overall_safety_classification, 'SAFE');
      assert.ok(res.body.legal_disclaimer);
    });

    it('should reject identical origin and destination with 400 IDENTICAL_COORDINATES', async () => {
      const res = await request
        .post('/api/v1/marine/routes/plan')
        .send({
          origin: { latitude: 9.28, longitude: 79.12 },
          destination: { latitude: 9.28, longitude: 79.12 }
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'IDENTICAL_COORDINATES');
    });

    it('should reject missing coordinates with 400 MISSING_COORDINATES', async () => {
      const res = await request
        .post('/api/v1/marine/routes/plan')
        .send({
          origin: { latitude: 9.28, longitude: 79.12 }
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'MISSING_COORDINATES');
    });

    it('should reject out-of-range coordinates with 400 INVALID_COORDINATES', async () => {
      const res = await request
        .post('/api/v1/marine/routes/plan')
        .send({
          origin: { latitude: 120.0, longitude: 79.12 },
          destination: { latitude: 9.45, longitude: 79.35 }
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_COORDINATES');
    });
  });

  describe('GET /api/v1/marine/routes/plan', () => {
    it('should support query parameters and return 200', async () => {
      const res = await request
        .get('/api/v1/marine/routes/plan')
        .query({
          origin_lat: 9.28,
          origin_lon: 79.12,
          dest_lat: 9.45,
          dest_lon: 79.35,
          preference: 'DIRECT'
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.candidate_routes.length >= 1);
    });

    it('should reject missing query parameters with 400 MISSING_COORDINATES', async () => {
      const res = await request
        .get('/api/v1/marine/routes/plan')
        .query({ origin_lat: 9.28, origin_lon: 79.12 })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'MISSING_COORDINATES');
    });
  });
});
