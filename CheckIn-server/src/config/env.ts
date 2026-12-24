import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CORS_ORIGINS: z.string().default('*'),
  APP_TIMEZONE: z.string().default('Asia/Jerusalem'),
  // תוספת של Claude: כתובת האתר (לקישורים במיילים) ושליחת מיילים דרך Resend. בלי מפתח — לא נשלחים מיילים.
  APP_URL: z.string().url().default('http://localhost:5180'),
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default('CheckIn <onboarding@resend.dev>'),
  /** Optional: key for encrypting two-factor secrets (default: derived from JWT_SECRET). */
  TWO_FACTOR_KEY: z.string().min(32).optional(),
  // תוספת של Claude: התראות דחיפה (Web Push). בלי שני המפתחות — ההתראות כבויות והאתר עובד כרגיל.
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:admin@example.com'),
  // תוספת של Claude: כניסה עם Google / Microsoft. בלי מזהה — הכפתור לא מוצג.
  GOOGLE_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_ID: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  // Fail fast: a server without a database or a secret must not start.
  throw new Error(`Invalid environment variables:\n${problems}\nSee .env.example`);
}

export const env = parsed.data;

export const corsOrigins: string[] | '*' =
  env.CORS_ORIGINS.trim() === '*'
    ? '*'
    : env.CORS_ORIGINS.split(',')
        .map((o) => o.trim())
        .filter(Boolean);
