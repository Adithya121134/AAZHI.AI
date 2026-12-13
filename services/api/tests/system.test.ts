import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('API Gateway System Endpoints', () => {
  const app = createApp();

  it('GET /api/v1/system/info should return 200 with platform capabilities', async () => {
    const res = await request(app).get('/api/v1/system/info');
    assert.equal(res.status, 200);
    assert.equal(res.body.application, 'AAZHI (ஆழி) — Marine Intelligence & Safety Platform');
    assert.equal(res.body.version, '1.0.0');
    assert.equal(res.body.apiVersion, 'v1');
    assert.ok(res.body.runtime);
    assert.ok(res.body.capabilities);
    assert.equal(res.body.capabilities.smsFallbackOperational, false); // Explicitly false
    assert.equal(typeof res.body.capabilities.incoisAdvisoryAdapter, 'boolean');

    // Security check: verify no secrets or internal credentials leaked
    const jsonStr = JSON.stringify(res.body);
    assert.equal(jsonStr.includes('password'), false);
    assert.equal(jsonStr.includes('secret'), false);
    assert.equal(jsonStr.includes('key'), false);
  });
});
