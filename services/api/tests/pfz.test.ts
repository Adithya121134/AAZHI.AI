import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Autonomous Potential Fishing Zone (PFZ) Discovery API', () => {
  const request = supertest(app);

  it('GET /api/v1/marine/pfz/candidates should return 200 with candidate zones and query metadata', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/candidates')
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data), 'Data should be an array of PFZ candidate zones');
    assert.ok(res.body.data.length >= 1, 'Should return at least 1 candidate zone');
    assert.ok(res.body.meta, 'Response should contain meta');
    assert.ok(res.body.meta.total >= 1);
    assert.ok(res.body.meta.bounds, 'Response should contain query bounds');

    const first = res.body.data[0];
    assert.ok(first.candidateId, 'Candidate must have candidateId');
    assert.ok(first.evidenceType, 'Candidate must have evidenceType');
    assert.ok(first.centroid, 'Candidate must have centroid');
    assert.ok(first.geometry, 'Candidate must have polygon geometry');
    assert.ok(typeof first.suitabilityScore === 'number', 'Candidate must have numeric suitabilityScore');
    assert.ok(first.suitabilityScore >= 0.0 && first.suitabilityScore <= 1.0, 'Score must be between 0 and 1');
    assert.ok(first.factorBreakdown, 'Candidate must have factor breakdown');
    assert.ok(first.safetyStatus, 'Candidate must have IMBL safety status');
    assert.ok(first.limitationsNotice, 'Candidate must have scientific limitations notice');
  });

  it('GET /api/v1/marine/pfz/candidates should filter by spatial bounding box', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/candidates?minLat=8.5&maxLat=9.5&minLon=78.5&maxLon=79.5')
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    for (const c of res.body.data) {
      assert.ok(
        c.centroid.lat >= 8.5 && c.centroid.lat <= 9.5,
        `Centroid lat ${c.centroid.lat} not in [8.5, 9.5]`
      );
      assert.ok(
        c.centroid.lon >= 78.5 && c.centroid.lon <= 79.5,
        `Centroid lon ${c.centroid.lon} not in [78.5, 79.5]`
      );
    }
  });

  it('GET /api/v1/marine/pfz/candidates should filter strictly by evidenceType', async () => {
    const officialRes = await request
      .get('/api/v1/marine/pfz/candidates?evidenceType=OFFICIAL_INCOIS_ADVISORY')
      .expect(200);

    assert.strictEqual(officialRes.body.success, true);
    for (const c of officialRes.body.data) {
      assert.strictEqual(
        c.evidenceType,
        'OFFICIAL_INCOIS_ADVISORY',
        'Should only return OFFICIAL_INCOIS_ADVISORY'
      );
    }

    const derivedRes = await request
      .get('/api/v1/marine/pfz/candidates?evidenceType=AAZHI_DERIVED_CANDIDATE')
      .expect(200);

    assert.strictEqual(derivedRes.body.success, true);
    for (const c of derivedRes.body.data) {
      assert.strictEqual(
        c.evidenceType,
        'AAZHI_DERIVED_CANDIDATE',
        'Should only return AAZHI_DERIVED_CANDIDATE'
      );
    }
  });

  it('GET /api/v1/marine/pfz/candidates should reject inverted latitude bounds with 400 INVALID_BOUNDS', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/candidates?minLat=12.0&maxLat=8.0')
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_BOUNDS');
  });

  it('GET /api/v1/marine/pfz/candidates should reject out-of-range bounds with 400 INVALID_QUERY_PARAM', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/candidates?minLat=-95.0')
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_QUERY_PARAM');
  });

  it('GET /api/v1/marine/pfz/candidates should reject unrecognized evidenceType with 400 INVALID_QUERY_PARAM', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/candidates?evidenceType=FABRICATED_ZONE')
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_QUERY_PARAM');
  });

  it('GET /api/v1/marine/pfz/candidates/:id should return 200 with full factor breakdown and geometry', async () => {
    const candidatesRes = await request.get('/api/v1/marine/pfz/candidates');
    const firstId = candidatesRes.body.data[0].candidateId;

    const res = await request
      .get(`/api/v1/marine/pfz/candidates/${encodeURIComponent(firstId)}`)
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.candidateId, firstId);
    assert.ok(res.body.data.factorBreakdown, 'Should include factor breakdown');
    assert.ok(res.body.data.limitationsNotice, 'Should include scientific limitations notice');
    assert.ok(res.body.data.freshnessStatus, 'Should include freshnessStatus');
  });

  it('GET /api/v1/marine/pfz/candidates/:id should return 404 for unknown candidate ID', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/candidates/NON_EXISTENT_PFZ_9999')
      .expect(404);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'NOT_FOUND');
  });

  it('GET /api/v1/marine/pfz/status should return 200 with engine metadata, model weights and disclaimers', async () => {
    const res = await request
      .get('/api/v1/marine/pfz/status')
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data.engineVersion, 'Should provide engineVersion');
    assert.ok(res.body.data.supportedEvidenceTypes, 'Should list evidence types');
    assert.ok(res.body.data.environmentalWeights, 'Should expose environmental weights');
    assert.ok(res.body.data.scientificDisclaimer, 'Must include scientific disclaimer');
    assert.strictEqual(res.body.data.catchProbabilityStatus, 'UNAVAILABLE');
  });
});
