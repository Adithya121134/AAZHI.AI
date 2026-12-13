import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Machine Learning & DNN Model Pipeline API (Phase 8)', () => {
  const request = supertest(app);

  describe('GET /api/v1/ml/models', () => {
    it('should return 200 with registered model cards', async () => {
      const res = await request.get('/api/v1/ml/models').expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.models));
      assert.ok(res.body.models.length >= 2);

      const modelIds = res.body.models.map((m: any) => m.model_id);
      assert.ok(modelIds.includes('spatial_unet_pfz_v1'));
      assert.ok(modelIds.includes('vessel_trajectory_rf_v1'));

      const unet = res.body.models.find((m: any) => m.model_id === 'spatial_unet_pfz_v1');
      assert.strictEqual(unet.status, 'OPERATIONAL_BASELINE');
      assert.ok(unet.parameters_count > 10000);
      assert.ok(unet.limitations.includes('does NOT predict actual catch quantity'));
    });
  });

  describe('GET /api/v1/ml/models/:modelId', () => {
    it('should return 200 with specific model card details', async () => {
      const res = await request.get('/api/v1/ml/models/spatial_unet_pfz_v1').expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.model.model_id, 'spatial_unet_pfz_v1');
      assert.ok(res.body.model.metrics);
      assert.ok(res.body.model.validation_strategy.includes('Spatial Block'));
    });

    it('should return 404 for unknown model ID', async () => {
      const res = await request.get('/api/v1/ml/models/non_existent_model_xyz').expect(404);
      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'MODEL_NOT_FOUND');
    });
  });

  describe('POST /api/v1/ml/suitability/predict', () => {
    it('should return 200 with spatial suitability inference, hotspots, and disclaimer', async () => {
      const res = await request
        .post('/api/v1/ml/suitability/predict')
        .send({
          minLat: 9.0,
          maxLat: 10.0,
          minLon: 79.0,
          maxLon: 80.0,
          gridSize: 32
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.model_id, 'spatial_unet_pfz_v1');
      assert.ok(Array.isArray(res.body.top_hotspots));
      assert.ok(res.body.top_hotspots.length >= 1);
      assert.ok(res.body.summary_statistics);
      assert.ok(typeof res.body.summary_statistics.mean_suitability === 'number');
      assert.ok(res.body.scientific_disclaimer.includes('do NOT guarantee fish presence'));
    });

    it('should reject invalid bounding box with min >= max as 400 Bad Request', async () => {
      const res = await request
        .post('/api/v1/ml/suitability/predict')
        .send({ minLat: 10.5, maxLat: 9.0, minLon: 79.0, maxLon: 80.0 })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_BOUNDS');
    });

    it('should reject out-of-range coordinates as 400 Bad Request', async () => {
      const res = await request
        .post('/api/v1/ml/suitability/predict')
        .send({ minLat: 95.0, maxLat: 100.0, minLon: 79.0, maxLon: 80.0 })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'OUT_OF_RANGE_COORDINATES');
    });
  });

  describe('POST /api/v1/ml/trajectories/classify', () => {
    it('should classify movement pattern from trajectory positions', async () => {
      const res = await request
        .post('/api/v1/ml/trajectories/classify')
        .send({
          positions: [
            { latitude: 9.10, longitude: 79.10, sog_knots: 9.0, cog_deg: 50.0, timestamp: '2026-10-20T10:00:00Z' },
            { latitude: 9.15, longitude: 79.15, sog_knots: 9.2, cog_deg: 51.0, timestamp: '2026-10-20T10:15:00Z' },
            { latitude: 9.20, longitude: 79.20, sog_knots: 9.1, cog_deg: 49.0, timestamp: '2026-10-20T10:30:00Z' }
          ]
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.data.predicted_class);
      assert.ok(typeof res.body.data.confidence === 'number');
      assert.ok(res.body.data.class_probabilities);
      assert.ok(res.body.data.interpretation_notice.includes('Scientific Notice'));
    });

    it('should classify movement pattern from kinematic feature vector', async () => {
      const res = await request
        .post('/api/v1/ml/trajectories/classify')
        .send({
          features: {
            mean_speed_knots: 0.2,
            std_speed_knots: 0.05,
            max_speed_knots: 0.4,
            low_speed_ratio: 1.0,
            mean_turn_rate_deg_s: 0.01,
            std_course_deg: 12.0,
            directional_entropy: 0.6,
            straightness_index: 0.05,
            segment_duration_mins: 180.0,
            acceleration_variance: 0.0001
          }
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.predicted_class, 'STATIONARY_ANCHORAGE');
    });

    it('should reject empty request body with 400 Bad Request', async () => {
      const res = await request
        .post('/api/v1/ml/trajectories/classify')
        .send({})
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_INPUT');
    });
  });

  describe('POST /api/v1/ml/validation/spatial-cv', () => {
    it('should return spatial block cross-validation and zero-leakage audit', async () => {
      const res = await request
        .post('/api/v1/ml/validation/spatial-cv')
        .send({ gridSize: 32 })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.spatial_unet_validation);
      assert.strictEqual(res.body.spatial_unet_validation.leakage_protection_status, 'VERIFIED_ZERO_SPATIAL_LEAKAGE');
      assert.ok(res.body.vessel_classifier_validation);
      assert.strictEqual(res.body.vessel_classifier_validation.leakage_protection_status, 'VERIFIED_ZERO_VESSEL_LEAKAGE');
      assert.strictEqual(res.body.leakage_audit.spatial_autocorrelation_leakage_prevented, true);
      assert.strictEqual(res.body.leakage_audit.vessel_identity_memorization_prevented, true);
    });
  });
});
