import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { env } from '../config/env';

/**
 * תוספת של Claude: הצפנה של סודות במסד (למשל הסוד של האימות הדו־שלבי), ב־AES-256-GCM.
 * המפתח נגזר מ־TWO_FACTOR_KEY, ואם אינו מוגדר — מ־JWT_SECRET.
 */
const key = Buffer.from(hkdfSync('sha256', env.TWO_FACTOR_KEY ?? env.JWT_SECRET, 'checkin', 'secret-box', 32));

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decryptSecret(box: string): string {
  const [iv, tag, data] = box.split('.').map((part) => Buffer.from(part, 'base64url'));
  if (!iv || !tag || !data) throw new Error('Invalid secret box');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
