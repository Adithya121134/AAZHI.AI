import crypto from 'crypto';

const SCRYPT_PARAMS = {
  N: 16384, // CPU/memory cost
  r: 8,     // Block size
  p: 1,     // Parallelization
  keylen: 64,
  maxmem: 32 * 1024 * 1024,
};

export async function hashPassword(password: string): Promise<string> {
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const salt = crypto.randomBytes(16);
  return new Promise<string>((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_PARAMS.keylen,
      { N: SCRYPT_PARAMS.N, r: SCRYPT_PARAMS.r, p: SCRYPT_PARAMS.p, maxmem: SCRYPT_PARAMS.maxmem },
      (err, derivedKey) => {
        if (err) return reject(err);
        const saltHex = salt.toString('hex');
        const hashHex = derivedKey.toString('hex');
        resolve(`$scrypt$N=${SCRYPT_PARAMS.N},r=${SCRYPT_PARAMS.r},p=${SCRYPT_PARAMS.p}$${saltHex}$${hashHex}`);
      }
    );
  });
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash) return false;

  const parts = storedHash.split('$');
  // Format: ["", "scrypt", "N=16384,r=8,p=1", "saltHex", "hashHex"]
  if (parts.length !== 5 || parts[1] !== 'scrypt') {
    return false;
  }

  const saltHex = parts[3];
  const storedKeyHex = parts[4];
  const salt = Buffer.from(saltHex, 'hex');
  const storedKey = Buffer.from(storedKeyHex, 'hex');

  // Parse parameters
  const paramMatches = parts[2].match(/N=(\d+),r=(\d+),p=(\d+)/);
  if (!paramMatches) return false;

  const N = parseInt(paramMatches[1], 10);
  const r = parseInt(paramMatches[2], 10);
  const p = parseInt(paramMatches[3], 10);

  return new Promise<boolean>((resolve) => {
    crypto.scrypt(
      password,
      salt,
      storedKey.length,
      { N, r, p, maxmem: SCRYPT_PARAMS.maxmem },
      (err, derivedKey) => {
        if (err) return resolve(false);
        try {
          // Constant-time comparison to prevent timing attacks
          const isMatch = crypto.timingSafeEqual(derivedKey, storedKey);
          resolve(isMatch);
        } catch {
          resolve(false);
        }
      }
    );
  });
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (!password || password.length < 8) {
    return { valid: false, reason: 'Password must contain at least 8 characters.' };
  }
  if (!/[a-zA-Z]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one numeric digit.' };
  }
  return { valid: true };
}
