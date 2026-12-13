import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Marine Observations & Data Ingestion API', () => {
  const request = supertest(app);

  async function getSessionToken(email: string): Promise<string> {
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    return res.body.data.token;
  }

  it('GET /api/v1/marine/observations should return 200 with observation records and metadata', async () => {
    const res = await request
      .get('/api/v1/marine/observations?limit=10')
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length >= 1);
    assert.ok(res.body.meta);
    assert.ok(res.body.meta.total >= 1);

    const first = res.body.data[0];
    assert.ok(first.id || first.observation_id);
    assert.ok(first.providerId || first.source_id);
    assert.ok(first.freshnessStatus || first.freshness_status);
  });

  it('GET /api/v1/marine/providers should return 200 with registered provider directory', async () => {
    const res = await request
      .get('/api/v1/marine/providers')
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length >= 4);

    const providerIds = res.body.data.map((p: any) => p.provider_id || p.providerId);
    assert.ok(providerIds.includes('OPEN_METEO_MARINE'));
    assert.ok(providerIds.includes('INCOIS_PFZ'));
  });

  it('POST /api/v1/marine/ingest should reject anonymous requests with 401 Unauthenticated', async () => {
    const res = await request
      .post('/api/v1/marine/ingest')
      .send({ providerId: 'OPEN_METEO_MARINE' })
      .expect(401);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'UNAUTHENTICATED');
  });

  it('POST /api/v1/marine/ingest should deny FISHERMAN role with 403 Forbidden', async () => {
    const token = await getSessionToken('fisherman@aazhi.gov.in');

    const res = await request
      .post('/api/v1/marine/ingest')
      .set('Authorization', `Bearer ${token}`)
      .send({ providerId: 'OPEN_METEO_MARINE' })
      .expect(403);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
  });

  it('POST /api/v1/marine/ingest should allow ADMIN role with 200 OK and record audit run', async () => {
    const token = await getSessionToken('admin@aazhi.gov.in');

    const res = await request
      .post('/api/v1/marine/ingest')
      .set('Authorization', `Bearer ${token}`)
      .send({ providerId: 'OPEN_METEO_MARINE', latitude: 9.28, longitude: 79.12 })
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data);

    // Verify ingestion status history includes the run
    const statusRes = await request
      .get('/api/v1/marine/ingest/status')
      .expect(200);

    assert.strictEqual(statusRes.body.success, true);
    assert.ok(Array.isArray(statusRes.body.data));
    assert.ok(statusRes.body.data.length >= 1);
  });

  it('GET /api/v1/marine/observations should filter by spatial bounding box', async () => {
    const res = await request
      .get('/api/v1/marine/observations?minLat=9.0&maxLat=10.0&minLon=79.0&maxLon=80.0')
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    for (const obs of res.body.data) {
      const lat = obs.latitude || obs.geometry?.coordinates?.[1];
      const lon = obs.longitude || obs.geometry?.coordinates?.[0];
      if (lat !== undefined && lon !== undefined) {
        assert.ok(lat >= 9.0 && lat <= 10.0, `Latitude ${lat} not in [9.0, 10.0]`);
        assert.ok(lon >= 79.0 && lon <= 80.0, `Longitude ${lon} not in [79.0, 80.0]`);
      }
    }
  });

  it('GET /api/v1/marine/observations should return 400 on inverted latitude bounds (minLat > maxLat)', async () => {
    const res = await request
      .get('/api/v1/marine/observations?minLat=12.0&maxLat=9.0')
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_BOUNDS');
  });

  it('GET /api/v1/marine/observations should return 400 on out-of-range coordinate (minLat < -90)', async () => {
    const res = await request
      .get('/api/v1/marine/observations?minLat=-105')
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_QUERY_PARAM');
  });

  it('GET /api/v1/marine/observations should return 400 on inverted time window (fromTime > toTime)', async () => {
    const res = await request
      .get('/api/v1/marine/observations?fromTime=2026-10-25T00:00:00Z&toTime=2026-10-20T00:00:00Z')
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_DATE_RANGE');
  });
});
