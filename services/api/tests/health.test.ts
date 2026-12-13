import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('API Gateway Foundation Probes', () => {
  const app = createApp();

  it('GET /health should return 200 with process health payload', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'healthy');
    assert.equal(res.body.service, 'aazhi-api-gateway');
    assert.ok(typeof res.body.uptimeSeconds === 'number');
    assert.ok(res.body.timestamp);
    assert.ok(res.headers['x-request-id']);
  });

  it('GET /ready should return 503 when dependencies are offline in unmocked environment', async () => {
    delete process.env.ALLOW_OFFLINE_DEV;
    delete process.env.DB_OVERRIDE_CONNECTED;

    const res = await request(app).get('/ready');
    assert.equal(res.status, 503);
    assert.equal(res.body.ready, false);
    assert.equal(res.body.status, 'not_ready');
    assert.ok(res.body.dependencies);
    assert.equal(res.body.dependencies.database.connected, false);
  });

  it('GET /ready should return 200 when offline development mode is enabled', async () => {
    process.env.ALLOW_OFFLINE_DEV = 'true';

    const res = await request(app).get('/ready');
    assert.equal(res.status, 200);
    assert.equal(res.body.ready, true);
    assert.equal(res.body.status, 'ready');

    delete process.env.ALLOW_OFFLINE_DEV;
  });

  it('GET /unknown-route should return 404 with standard error format and requestId', async () => {
    const res = await request(app).get('/unknown-route-nonexistent');
    assert.equal(res.status, 404);
    assert.ok(res.body.error);
    assert.equal(res.body.error.code, 'NOT_FOUND');
    assert.ok(res.body.error.message.includes('Route not found'));
    assert.ok(res.body.error.requestId);
    assert.ok(res.body.error.timestamp);
  });
});
