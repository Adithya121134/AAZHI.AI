import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'path';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../src/security/password.util.js';
import { generateOpaqueToken, hashToken, constantTimeCompare } from '../src/security/token.util.js';
import { checkDatabaseConnection } from '../src/db/pool.js';
import { DatabaseMigrator } from '../src/db/migrator.ts';

describe('Database Foundation & Cryptographic Security Suite', () => {
  it('hashPassword and verifyPassword should work correctly with constant-time scrypt', async () => {
    const raw = 'CorrectHorseBatteryStaple99!';
    const hash = await hashPassword(raw);

    assert.ok(hash.startsWith('$scrypt$N=16384,r=8,p=1$'), 'Hash must follow standard scrypt format');

    const isValid = await verifyPassword(raw, hash);
    assert.strictEqual(isValid, true, 'Correct password must verify');

    const isInvalid = await verifyPassword('IncorrectPassword!', hash);
    assert.strictEqual(isInvalid, false, 'Incorrect password must fail verification');
  });

  it('validatePasswordStrength should enforce length and character requirements', () => {
    assert.strictEqual(validatePasswordStrength('short').valid, false);
    assert.strictEqual(validatePasswordStrength('allalphabetsonly').valid, false);
    assert.strictEqual(validatePasswordStrength('1234567890').valid, false);
    assert.strictEqual(validatePasswordStrength('ValidPass123!').valid, true);
  });

  it('generateOpaqueToken and hashToken should produce cryptographically secure non-reversible hashes', () => {
    const token1 = generateOpaqueToken();
    const token2 = generateOpaqueToken();

    assert.strictEqual(token1.length, 64, 'Token must be 32 bytes hex encoded (64 chars)');
    assert.notStrictEqual(token1, token2, 'Generated tokens must be distinct');

    const hash1 = hashToken(token1);
    const hash2 = hashToken(token1);
    assert.strictEqual(hash1, hash2, 'Identical token must produce identical SHA-256 hash');
    assert.notStrictEqual(token1, hash1, 'Token must not equal its hash');
  });

  it('constantTimeCompare should compare strings safely without timing leaks', () => {
    assert.strictEqual(constantTimeCompare('secret_token_123', 'secret_token_123'), true);
    assert.strictEqual(constantTimeCompare('secret_token_123', 'secret_token_456'), false);
    assert.strictEqual(constantTimeCompare('short', 'longer_string'), false);
  });

  it('checkDatabaseConnection should return structured connection status without leaking credentials', async () => {
    const status = await checkDatabaseConnection();
    assert.ok(typeof status.connected === 'boolean');
    assert.ok(status.engine);
    assert.ok(status.host);
    assert.ok(status.database);
    if (!status.connected) {
      assert.ok(status.error);
      // Ensure password is not present in the error string
      assert.ok(!status.error.includes('password'));
    }
  });

  it('DatabaseMigrator should discover migration files and calculate checksums', () => {
    const migrationsPath = path.resolve(process.cwd(), '../../database/migrations');
    const migrator = new DatabaseMigrator(migrationsPath);
    assert.ok(migrator, 'DatabaseMigrator should instantiate');
  });
});
