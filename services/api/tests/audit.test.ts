import { describe, it } from 'node:test';
import assert from 'node:assert';
import supertest from 'supertest';
import { app } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';

describe('Audit Logging & Data Governance Suite', () => {
  const request = supertest(app);

  it('should record audit event with sanitized details and without plain passwords', async () => {
    const rawPassword = 'SensitiveSecret123!';
    const auditRecord = await auditRepository.record({
      actorId: 'test-actor-123',
      eventType: 'AUTH_TEST_EVENT',
      action: 'Testing audit redaction',
      resourceType: 'TEST',
      outcome: 'SUCCESS',
      details: {
        username: 'test_fisherman',
        password: rawPassword, // Must be redacted
        token: 'secret_opaque_token', // Must be redacted
        innocentField: 'harbor_mandapam',
      },
    });

    assert.ok(auditRecord.id);
    assert.strictEqual(auditRecord.details?.password, '[REDACTED]', 'Password must be redacted');
    assert.strictEqual(auditRecord.details?.token, '[REDACTED]', 'Token must be redacted');
    assert.strictEqual(auditRecord.details?.innocentField, 'harbor_mandapam');
  });

  it('should capture failed login attempts in audit logs with FAILURE outcome and no credential leaks', async () => {
    await request
      .post('/api/v1/auth/login')
      .send({ email: 'fisherman@aazhi.gov.in', password: 'DefiniteWrongPassword!' })
      .expect(401);

    const { logs } = await auditRepository.query({ eventType: 'AUTH_LOGIN_FAILED', limit: 1 });
    assert.ok(logs.length > 0, 'Failed login audit event must be recorded');
    const latest = logs[0];
    assert.strictEqual(latest.outcome, 'FAILURE');
    assert.strictEqual(latest.eventType, 'AUTH_LOGIN_FAILED');
    // Ensure no password was stored anywhere in details
    const detailsStr = JSON.stringify(latest.details);
    assert.ok(!detailsStr.includes('DefiniteWrongPassword!'), 'Password must never be logged');
  });

  it('should query audit records with pagination and filters', async () => {
    const { logs, total } = await auditRepository.query({ limit: 5, offset: 0 });
    assert.ok(Array.isArray(logs));
    assert.ok(logs.length <= 5);
    assert.ok(typeof total === 'number');
  });
});
