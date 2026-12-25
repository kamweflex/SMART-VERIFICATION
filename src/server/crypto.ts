import crypto from 'crypto';

// Ephemeral fallback strictly for local/preview environments when env vars are unset.
// In production, set ENCRYPTION_KEY and SESSION_SECRET (64 hex chars / 32 bytes) in Secrets.
const EPHEMERAL_ENC_KEY = crypto.randomBytes(32);

function readNormalizedEncryptionKey(): string {
  const raw = process.env['ENCRYPTION_KEY']?.trim() || '';
  return raw.replace(/^["']|["']$/g, '').trim();
}

export function isPersistentEncryptionKeyConfigured(): boolean {
  return readNormalizedEncryptionKey().length >= 32;
}

function getEncryptionKey(): Buffer {
  const envKey = readNormalizedEncryptionKey();
  if (envKey.length >= 32) {
    if (/^[0-9a-fA-F]{64}$/.test(envKey)) {
      return Buffer.from(envKey, 'hex');
    }
    return crypto.createHash('sha256').update(envKey).digest();
  }

  // Production must never encrypt persistent records with a process-local key:
  // it changes on restart and makes provider credentials/results permanently unreadable.
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('Persistent ENCRYPTION_KEY is required in production.');
  }

  return EPHEMERAL_ENC_KEY;
}

export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(`scrypt:${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!storedHash || !storedHash.startsWith('scrypt:')) {
      resolve(false);
      return;
    }
    const parts = storedHash.split(':');
    if (parts.length !== 3) {
      resolve(false);
      return;
    }
    const [, salt, keyHex] = parts;
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) {
        resolve(false);
        return;
      }
      const keyBuf = Buffer.from(keyHex, 'hex');
      if (keyBuf.length !== derivedKey.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(keyBuf, derivedKey));
    });
  });
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateNumericOtp(digits = 6): string {
  const max = Math.pow(10, digits);
  const num = crypto.randomInt(0, max);
  return String(num).padStart(digits, '0');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hmacIdentifier(value: string): string {
  return crypto.createHmac('sha256', getEncryptionKey()).update(value.trim()).digest('hex');
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    const parts = payload.split(':');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function maskIdentifier(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (clean.length <= 4) return '****';
  const last4 = clean.slice(-4);
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${last4}`;
}

export function maskPhone(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (clean.length < 7) return '****';
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

export function generateReference(prefix: 'VER' | 'WAL' | 'PAY' | 'REF'): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `NT-${prefix}-${datePart}-${randPart}`;
}

export function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
