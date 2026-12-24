import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

/**
 * תוספת של Claude: הגבלת ניסיונות, נגד ניחוש סיסמאות.
 * בבדיקות האוטומטיות ההגבלה כבויה (כל הבקשות מגיעות מאותה כתובת), חוץ מהבדיקה של ההגבלה עצמה.
 */
const enabled = () => env.NODE_ENV !== 'test' || process.env.RATE_LIMIT_IN_TESTS === 'true';

const tooMany = {
  error: { code: 'TOO_MANY_REQUESTS', message: 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות' },
};

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/** Login: 10 attempts per 15 minutes for the same email from the same address. */
export const loginLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skip: () => !enabled(),
  keyGenerator: (req: Request) => `${req.ip}|${String(req.body?.email ?? '').toLowerCase()}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
});

/** Sign-up, invitations and password reset: 30 requests per 15 minutes from one address. */
export const accountLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 30,
  skip: () => !enabled(),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
});
