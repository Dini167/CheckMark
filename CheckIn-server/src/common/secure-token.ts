import { createHash, randomBytes } from 'node:crypto';

/**
 * תוספת של Claude: טוקן חד־פעמי לקישורים (הזמנה, איפוס סיסמה).
 * הטוקן עצמו נשלח רק למשתמש; במסד נשמר רק ה־SHA-256 שלו, כך שגם מי שקורא את המסד לא יכול להשתמש בקישור.
 */
export function createSecureToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
