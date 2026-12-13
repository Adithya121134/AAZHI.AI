import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/auth.middleware.js';

describe('Authentication & Session Management Endpoints', () => {
  const request = supertest(app);

  it('POST /api/v1/auth/login should authenticate valid fisherman credentials and set HttpOnly session cookie', async () => {
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email: 'fisherman@aazhi.gov.in', password: 'Password123!' })
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data.token, 'Should return opaque session token');
    assert.strictEqual(res.body.data.user.email, 'fisherman@aazhi.gov.in');
    assert.strictEqual(res.body.data.user.role, 'FISHERMAN');
    assert.strictEqual(res.body.data.user.passwordHash, undefined, 'Password hash must never be returned');

    // Verify Set-Cookie header
    const cookies = res.headers['set-cookie'];
    assert.ok(cookies, 'Set-Cookie header must be present');
    const sessionCookie = cookies.find((c: string) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
    assert.ok(sessionCookie, 'aazhi_session cookie must be set');
    assert.ok(sessionCookie.includes('HttpOnly'), 'Cookie must have HttpOnly flag');
    assert.ok(sessionCookie.includes('SameSite=Lax'), 'Cookie must have SameSite=Lax');
  });

  it('POST /api/v1/auth/login should reject incorrect password with generic 401 error', async () => {
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email: 'fisherman@aazhi.gov.in', password: 'WrongPassword999!' })
      .expect(401);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_CREDENTIALS');
    assert.strictEqual(res.body.error.message, 'Invalid email or password.');
  });

  it('POST /api/v1/auth/login should reject non-existent user with identical 401 error to prevent enumeration', async () => {
    const res = await request
      .post('/api/v1/auth/login')
      .send({ email: 'nonexistent.user@aazhi.gov.in', password: 'Password123!' })
      .expect(401);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'INVALID_CREDENTIALS');
    assert.strictEqual(res.body.error.message, 'Invalid email or password.');
  });

  it('POST /api/v1/auth/register should create a new user account with hashed password', async () => {
    const uniqueEmail = `test.pilot.${Date.now()}@aazhi.gov.in`;
    const res = await request
      .post('/api/v1/auth/register')
      .send({
        email: uniqueEmail,
        fullName: 'Test Pilot User',
        password: 'SecurePass987!',
        role: 'FISHERMAN',
        preferredLanguage: 'ta',
      })
      .expect(201);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.user.email, uniqueEmail);
    assert.strictEqual(res.body.data.user.role, 'FISHERMAN');
    assert.strictEqual(res.body.data.user.passwordHash, undefined, 'Password hash must not be exposed');

    // Test that newly registered user can now login
    const loginRes = await request
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail, password: 'SecurePass987!' })
      .expect(200);

    assert.strictEqual(loginRes.body.data.user.email, uniqueEmail);
  });

  it('POST /api/v1/auth/register should reject weak passwords', async () => {
    const res = await request
      .post('/api/v1/auth/register')
      .send({
        email: 'weakpass@aazhi.gov.in',
        fullName: 'Weak User',
        password: '123', // Too short
      })
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'WEAK_PASSWORD');
  });

  it('GET /api/v1/auth/me should return authenticated user profile via session cookie', async () => {
    // 1. Login to obtain session cookie
    const loginRes = await request
      .post('/api/v1/auth/login')
      .send({ email: 'researcher@aazhi.gov.in', password: 'Password123!' })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'];

    // 2. Query /me endpoint using cookie
    const meRes = await request
      .get('/api/v1/auth/me')
      .set('Cookie', cookies)
      .expect(200);

    assert.strictEqual(meRes.body.success, true);
    assert.strictEqual(meRes.body.data.user.email, 'researcher@aazhi.gov.in');
    assert.strictEqual(meRes.body.data.user.role, 'RESEARCHER');
    assert.ok(meRes.body.data.session.expiresAt);
  });

  it('GET /api/v1/auth/me should support Authorization Bearer token header', async () => {
    const loginRes = await request
      .post('/api/v1/auth/login')
      .send({ email: 'authority@aazhi.gov.in', password: 'Password123!' })
      .expect(200);

    const token = loginRes.body.data.token;

    const meRes = await request
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    assert.strictEqual(meRes.body.success, true);
    assert.strictEqual(meRes.body.data.user.email, 'authority@aazhi.gov.in');
    assert.strictEqual(meRes.body.data.user.role, 'AUTHORITY');
  });

  it('GET /api/v1/auth/me should return 401 when unauthenticated', async () => {
    const res = await request
      .get('/api/v1/auth/me')
      .expect(401);

    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, 'UNAUTHENTICATED');
  });

  it('POST /api/v1/auth/logout should revoke session and clear cookie', async () => {
    const loginRes = await request
      .post('/api/v1/auth/login')
      .send({ email: 'admin@aazhi.gov.in', password: 'Password123!' })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'];
    const token = loginRes.body.data.token;

    // Logout
    const logoutRes = await request
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies)
      .expect(200);

    assert.strictEqual(logoutRes.body.success, true);

    // Verify session is now invalid on /me
    await request
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });
});
