import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Maritime Boundary & Geofencing API (Phase 11)', () => {
  const request = supertest(app);

  describe('POST /api/v1/marine/geofence/check', () => {
    it('should return 200 and verify safe clearance at Mandapam', async () => {
      const res = await request
        .post('/api/v1/marine/geofence/check')
        .send({
          latitude: 9.28,
          longitude: 79.12,
          warning_buffer_km: 5.0,
          danger_buffer_km: 2.0
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.status, 'CLEAR');
      assert.strictEqual(res.body.source_status, 'VERIFIED_TREATY');
      assert.ok(res.body.distance_km > 10.0);
      assert.ok(res.body.closest_point);
      assert.ok(res.body.legal_disclaimer);
    });

    it('should detect CRITICAL_PROXIMITY near IMBL turning point', async () => {
      const res = await request
        .post('/api/v1/marine/geofence/check')
        .send({
          latitude: 9.3667,
          longitude: 79.5333,
          warning_buffer_km: 5.0,
          danger_buffer_km: 2.0
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.status, 'CRITICAL_PROXIMITY');
      assert.ok(res.body.distance_km < 1.0);
    });

    it('should reject missing coordinates with 400 MISSING_COORDINATES', async () => {
      const res = await request
        .post('/api/v1/marine/geofence/check')
        .send({
          warning_buffer_km: 5.0
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'MISSING_COORDINATES');
    });

    it('should reject out-of-range coordinates with 400 INVALID_COORDINATES', async () => {
      const res = await request
        .post('/api/v1/marine/geofence/check')
        .send({
          latitude: 120.0,
          longitude: 79.12
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_COORDINATES');
    });

    it('should reject non-positive buffer with 400 INVALID_BUFFER', async () => {
      const res = await request
        .post('/api/v1/marine/geofence/check')
        .send({
          latitude: 9.28,
          longitude: 79.12,
          warning_buffer_km: -3.0
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_BUFFER');
    });
  });

  describe('GET /api/v1/marine/geofence/check', () => {
    it('should support query parameters and return 200', async () => {
      const res = await request
        .get('/api/v1/marine/geofence/check')
        .query({ latitude: 9.28, longitude: 79.12, warning_buffer_km: 5.0 })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.status);
      assert.ok(res.body.distance_km !== undefined);
    });

    it('should reject missing query parameters with 400', async () => {
      const res = await request
        .get('/api/v1/marine/geofence/check')
        .query({ latitude: 9.28 })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'MISSING_COORDINATES');
    });
  });
});
