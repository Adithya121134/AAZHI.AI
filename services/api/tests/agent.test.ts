import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Collaborative Multi-Agent Marine Intelligence API (Phase 9)', () => {
  const request = supertest(app);

  describe('GET /api/v1/agents/status', () => {
    it('should return 200 with registered agent roles and orchestrator status', async () => {
      const res = await request.get('/api/v1/agents/status').expect(200);

      assert.strictEqual(res.body.success, true);
      assert.ok(Array.isArray(res.body.registered_agents));
      assert.strictEqual(res.body.registered_agents.length, 9);

      // Verify all 9 typed specialist agents are listed
      const expectedAgents = [
        'intent_understanding',
        'planning_orchestrator',
        'marine_data',
        'fishing_zone',
        'vessel_intelligence',
        'weather_safety',
        'route_planning',
        'evidence_verification',
        'response_synthesis'
      ];
      for (const agent of expectedAgents) {
        assert.ok(res.body.registered_agents.includes(agent), `Missing registered agent: ${agent}`);
      }

      // Verify degraded mode handling and safety capabilities
      assert.ok(res.body.capabilities);
      assert.strictEqual(res.body.capabilities.deterministic_safety_overrides, true);
      assert.ok(res.body.degraded_mode !== undefined);
    });
  });

  describe('POST /api/v1/agents/execute - Validation Rules', () => {
    it('should reject request with missing query', async () => {
      const res = await request
        .post('/api/v1/agents/execute')
        .send({})
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_QUERY');
    });

    it('should reject request with whitespace-only query', async () => {
      const res = await request
        .post('/api/v1/agents/execute')
        .send({ query: '   ' })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_QUERY');
    });

    it('should reject request with invalid bounding box', async () => {
      const res = await request
        .post('/api/v1/agents/execute')
        .send({
          query: 'Check zone',
          bounding_box: { min_lat: 12.0, max_lat: 9.0, min_lon: 79.0, max_lon: 80.0 }
        })
        .expect(400);

      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'INVALID_BOUNDING_BOX');
    });
  });

  describe('POST /api/v1/agents/execute - Execution and Trace Verification', () => {
    it('should execute marine workflow and return verified intelligence result', async () => {
      const res = await request
        .post('/api/v1/agents/execute')
        .send({
          query: 'Find tuna fishing zones near 9.25N, 79.15E and check weather hazards',
          language: 'en'
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      const data = res.body.data;
      assert.ok(data);
      assert.ok(data.trace_id);
      assert.ok(data.user_query);

      // Verify Intent Understanding Agent output
      assert.ok(data.intent);
      assert.ok(['PFZ_DISCOVERY', 'COMPREHENSIVE_MISSION'].includes(data.intent.intent_type));
      assert.strictEqual(data.intent.validation_passed, true);

      // Verify Execution Steps exist
      assert.ok(Array.isArray(data.execution_steps));
      assert.ok(data.execution_steps.length >= 3);
      for (const step of data.execution_steps) {
        assert.ok(step.agent_role);
        assert.ok(['COMPLETED', 'FAILED', 'SKIPPED', 'UNAVAILABLE'].includes(step.status));
        assert.ok(typeof step.duration_ms === 'number');
      }

      // Verify Evidence Verification Report exists
      assert.ok(data.verification_report);
      assert.strictEqual(data.verification_report.boundary_check_enforced, true);

      // Verify Risk Assessment
      assert.ok(data.risk_assessment);
      assert.ok(['LOW', 'MODERATE', 'HIGH', 'CRITICAL'].includes(data.risk_assessment.overall_risk_level));
      assert.ok(typeof data.risk_assessment.is_safe_to_navigate === 'boolean');

      // Verify Bilingual recommendations
      assert.ok(data.recommendation_en);
      assert.ok(data.recommendation_ta);

      // Verify limitations disclaimer is always present
      assert.ok(data.limitations_disclaimer);
    });

    it('should execute Tamil query and retain Tamil language preference', async () => {
      const res = await request
        .post('/api/v1/agents/execute')
        .send({
          query: 'ராமேஸ்வரம் பகுதியில் கடல் அலை மற்றும் புயல் எச்சரிக்கை உள்ளதா?'
        })
        .expect(200);

      assert.strictEqual(res.body.success, true);
      const data = res.body.data;
      assert.ok(data);
      assert.strictEqual(data.intent.language, 'ta');
      assert.ok(data.recommendation_ta.length > 10);
    });
  });

  describe('GET /api/v1/agents/traces/:traceId', () => {
    it('should return 404 for non-existent trace ID', async () => {
      const res = await request.get('/api/v1/agents/traces/trace_non_existent_9999').expect(404);
      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'TRACE_NOT_FOUND');
    });

    it('should retrieve trace for recently executed workflow if microservice is active', async () => {
      // Execute a workflow first
      const execRes = await request
        .post('/api/v1/agents/execute')
        .send({ query: 'Check marine conditions at 9.1N, 79.3E' })
        .expect(200);

      const traceId = execRes.body.data?.trace_id;
      if (traceId && !traceId.startsWith('trace_fallback_')) {
        const traceRes = await request.get(`/api/v1/agents/traces/${traceId}`).expect(200);
        assert.strictEqual(traceRes.body.success, true);
        assert.strictEqual(traceRes.body.data.trace_id, traceId);
      }
    });
  });
});
