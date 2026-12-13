import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';

describe('Role-Based Access Control (RBAC) & Authorization Guards', () => {
  const request = supertest(app);

  async function getSessionToken(email: string): Promise<string> {
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    return res.body.data.token;
  }

  it('GET /api/v1/audit/logs should reject anonymous requests with 401 Unauthenticated', async () => {
    const res = await request
      .get('/api/v1/audit/logs')
      .expect(401);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'UNAUTHENTICATED');
  });

  it('GET /api/v1/audit/logs should deny FISHERMAN role with 403 Forbidden', async () => {
    const token = await getSessionToken('fisherman@aazhi.gov.in');

    const res = await request
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    assert.ok(res.body.error.message.includes('ADMIN or AUTHORITY'));
  });

  it('GET /api/v1/audit/logs should deny RESEARCHER role with 403 Forbidden', async () => {
    const token = await getSessionToken('researcher@aazhi.gov.in');

    const res = await request
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
  });

  it('GET /api/v1/audit/logs should allow ADMIN role with 200 OK', async () => {
    const token = await getSessionToken('admin@aazhi.gov.in');

    const res = await request
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data.logs));
    assert.ok(typeof res.body.data.pagination.total === 'number');
  });

  it('GET /api/v1/audit/logs should allow AUTHORITY role with 200 OK', async () => {
    const token = await getSessionToken('authority@aazhi.gov.in');

    const res = await request
      .get('/api/v1/audit/logs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.strictEqual(res.body.success, true);
  });

  it('GET /api/v1/users/:id should permit user accessing their own profile', async () => {
    const token = await getSessionToken('fisherman@aazhi.gov.in');
    const myId = '11111111-1111-4111-a111-111111111111';

    const res = await request
      .get(`/api/v1/users/${myId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.user.id, myId);
  });

  it('GET /api/v1/users/:id should deny user accessing another user private profile (Cross-user isolation)', async () => {
    const token = await getSessionToken('fisherman@aazhi.gov.in');
    const otherUserId = '22222222-2222-4222-a222-222222222222'; // Researcher

    const res = await request
      .get(`/api/v1/users/${otherUserId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
  });

  it('GET /api/v1/users/:id should allow ADMIN to access any user profile', async () => {
    const adminToken = await getSessionToken('admin@aazhi.gov.in');
    const fishermanId = '11111111-1111-4111-a111-111111111111';

    const res = await request
      .get(`/api/v1/users/${fishermanId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.user.id, fishermanId);
  });
});
