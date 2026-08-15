import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const getEncryptionKeyBuffer = (): Buffer => {
  const rawKey =
    process.env.ENCRYPTION_KEY || 'default_aes_256_gcm_key_32_bytes_123';

  // Support 64-character hex string
  if (rawKey.length === 64 && /^[0-9a-fA-F]+$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }

  // Support 32-character UTF-8 string
  if (rawKey.length === 32) {
    return Buffer.from(rawKey, 'utf8');
  }

  // Fallback: derive secure 32-byte key via SHA-256
  return crypto.createHash('sha256').update(rawKey).digest();
};

const keyBuffer = getEncryptionKeyBuffer();

export const encryptData = (data: string): string => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuffer, iv);
  let encrypted = cipher.update(data, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
};

export const decryptData = (data: string): string => {
  const [iv, authTag, encrypted] = data.split(':');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    keyBuffer,
    Buffer.from(iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};
