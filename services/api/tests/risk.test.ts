import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Marine Risk Assessment MVP API (Phase 10)', () => {
  const request = supertest(app);

  describe('POST /api/v1/marine/risk/assess - Validation', () => {
    it('should reject invalid coordinates with 400 INVALID_COORDINATES', async () => {
      const res = await request
        .post('/api/v1/marine/risk/assess')
        .send({ latitude: 120.0, longitude: 79.2 })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_COORDINATES');
    });

    it('should reject missing coordinates in POST with 400', async () => {
      const res = await request
        .post('/api/v1/marine/risk/assess')
        .send({ wind_speed_knots: 15.0 })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_COORDINATES');
    });

    it('should reject GET request without coordinates with 400 MISSING_COORDINATES', async () => {
      const res = await request.get('/api/v1/marine/risk/assess').expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'MISSING_COORDINATES');
    });
  });

  describe('POST /api/v1/marine/risk/assess - Risk Evaluation & Deterministic Rules', () => {
    it('should return 200 with LOW risk for calm sea conditions', async () => {
      const res = await request
        .post('/api/v1/marine/risk/assess')
        .send({
          latitude: 9.25,
          longitude: 79.15,
          significant_wave_height_m: 0.8,
          wind_speed_knots: 8.0,
          distance_to_imbl_km: 16.0,
          fetch_live_data: false
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.overall_risk_level, 'LOW');
      assert.strictEqual(res.body.is_safe_for_artisanal_craft, true);
      assert.ok(Array.isArray(res.body.contributing_factors));
      assert.ok(res.body.explanation_en);
      assert.ok(res.body.limitations);
    });

    it('should return HIGH risk when wave height exceeds safety threshold (>= 2.5m)', async () => {
      const res = await request
        .post('/api/v1/marine/risk/assess')
        .send({
          latitude: 9.25,
          longitude: 79.15,
          significant_wave_height_m: 3.0,
          wind_speed_knots: 12.0,
          fetch_live_data: false
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.overall_risk_level, 'HIGH');
      assert.strictEqual(res.body.is_safe_for_artisanal_craft, false);
      assert.ok(res.body.hazards_detected.length > 0);
    });

    it('should return INSUFFICIENT_DATA when wave and wind observations are missing and no alert confirmed', async () => {
      const res = await request
        .post('/api/v1/marine/risk/assess')
        .send({
          latitude: 9.25,
          longitude: 79.15,
          fetch_live_data: false
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.overall_risk_level, 'INSUFFICIENT_DATA');
      assert.strictEqual(res.body.is_safe_for_artisanal_craft, false);
      assert.ok(res.body.missing_inputs.includes('significant_wave_height_m'));
    });
  });

  describe('GET /api/v1/marine/risk/assess - Query Parameters', () => {
    it('should evaluate risk via query parameters', async () => {
      const res = await request
        .get('/api/v1/marine/risk/assess?latitude=9.25&longitude=79.15&significant_wave_height_m=0.9&wind_speed_knots=10.0&fetch_live_data=false')
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.overall_risk_level, 'LOW');
      assert.strictEqual(res.body.is_safe_for_artisanal_craft, true);
    });
  });
});
