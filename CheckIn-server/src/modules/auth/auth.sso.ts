/**
 * תוספת של Claude: כניסה עם Google או Microsoft.
 *
 * הדפדפן מקבל מהספק אסימון זהות (ID token) חתום, והשרת בודק את החתימה מול המפתחות הציבוריים של הספק.
 * המשתמש מחבר את החשבון בעצמו, כשהוא כבר מחובר עם סיסמה. רק אחרי זה אפשר להיכנס עם הספק,
 * והחיפוש נעשה לפי המזהה הקבוע של החשבון — לא לפי המייל, שאצל Microsoft כל ארגון יכול לקבוע בעצמו.
 */
import type { SsoProvider } from '@prisma/client';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { audit } from '../../common/audit';
import type { AuthUser } from '../../common/auth';
import { AppError, badRequest, conflict, notFound, unauthorized } from '../../common/errors';
import { prisma } from '../../common/prisma';
import { env } from '../../config/env';
import { buildAuthResponse, checkSecondFactor } from './auth.service';

export interface VerifiedIdentity {
  subject: string;
  email: string | null;
}

type Verifier = (provider: SsoProvider, idToken: string) => Promise<VerifiedIdentity>;

const clientIds: Record<SsoProvider, string | undefined> = {
  GOOGLE: env.GOOGLE_CLIENT_ID,
  MICROSOFT: env.MICROSOFT_CLIENT_ID,
};

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const microsoftKeys = createRemoteJWKSet(new URL('https://login.microsoftonline.com/common/discovery/v2.0/keys'));

async function verifyGoogle(idToken: string, audience: string): Promise<VerifiedIdentity> {
  const { payload } = await jwtVerify(idToken, googleKeys, {
    audience,
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
  });
  return {
    subject: requireString(payload.sub),
    email: payload.email_verified === true ? stringOrNull(payload.email) : null,
  };
}

async function verifyMicrosoft(idToken: string, audience: string): Promise<VerifiedIdentity> {
  // Every organization (tenant) signs with the same keys but has its own issuer, so the issuer is checked against the token's tid.
  const { payload } = await jwtVerify(idToken, microsoftKeys, { audience });
  const tenantId = requireString(payload.tid);
  if (payload.iss !== `https://login.microsoftonline.com/${tenantId}/v2.0`) throw new Error('issuer mismatch');
  return {
    subject: `${tenantId}:${requireString(payload.oid)}`,
    email: stringOrNull(payload.email) ?? stringOrNull(payload.preferred_username),
  };
}

function requireString(value: JWTPayload[string]): string {
  if (typeof value !== 'string' || value.length === 0) throw new Error('missing claim');
  return value;
}

function stringOrNull(value: JWTPayload[string]): string | null {
  return typeof value === 'string' && value.length > 0 ? value.toLowerCase() : null;
}

const realVerifier: Verifier = (provider, idToken) => {
  const audience = clientIds[provider];
  if (!audience) throw badRequest('הכניסה הזו לא הוגדרה בשרת', 'SSO_NOT_CONFIGURED');
  return provider === 'GOOGLE' ? verifyGoogle(idToken, audience) : verifyMicrosoft(idToken, audience);
};

let verifier: Verifier = realVerifier;
/** Tests check the flow without real Google/Microsoft tokens. */
export function useTestVerifier(fake: Verifier) {
  verifier = fake;
}

async function verify(provider: SsoProvider, idToken: string): Promise<VerifiedIdentity> {
  try {
    return await verifier(provider, idToken);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw unauthorized('לא הצלחנו לאמת את החשבון. נא לנסות שוב', 'SSO_INVALID_TOKEN');
  }
}

export function ssoConfig() {
  return { google: env.GOOGLE_CLIENT_ID ?? null, microsoft: env.MICROSOFT_CLIENT_ID ?? null };
}

export async function ssoLogin(provider: SsoProvider, idToken: string, code?: string) {
  const identity = await verify(provider, idToken);
  const linked = await prisma.ssoIdentity.findUnique({
    where: { provider_subject: { provider, subject: identity.subject } },
    include: { user: { select: { id: true, twoFactorEnabled: true, twoFactorSecret: true } } },
  });
  if (!linked) {
    throw unauthorized(
      'החשבון הזה עוד לא מחובר לאתר. יש להיכנס פעם אחת עם סיסמה ולחבר אותו בעמוד "החשבון שלי"',
      'SSO_NOT_LINKED',
    );
  }
  checkSecondFactor(linked.user, code);
  return buildAuthResponse(linked.user.id);
}

export async function listIdentities(user: AuthUser) {
  const identities = await prisma.ssoIdentity.findMany({
    where: { userId: user.id },
    select: { provider: true, email: true, createdAt: true },
    orderBy: { provider: 'asc' },
  });
  return identities.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() }));
}

export async function linkIdentity(user: AuthUser, provider: SsoProvider, idToken: string) {
  const identity = await verify(provider, idToken);
  const taken = await prisma.ssoIdentity.findUnique({
    where: { provider_subject: { provider, subject: identity.subject } },
    select: { userId: true },
  });
  if (taken && taken.userId !== user.id) throw conflict('החשבון הזה כבר מחובר למשתמש אחר', 'SSO_ALREADY_LINKED');

  await prisma.ssoIdentity.upsert({
    where: { userId_provider: { userId: user.id, provider } },
    create: { userId: user.id, provider, subject: identity.subject, email: identity.email },
    update: { subject: identity.subject, email: identity.email },
  });
  await audit({ actor: user, action: 'SSO_LINKED', entityType: 'User', entityId: user.id, details: { provider } });
  return listIdentities(user);
}

export async function unlinkIdentity(user: AuthUser, provider: SsoProvider) {
  const deleted = await prisma.ssoIdentity.deleteMany({ where: { userId: user.id, provider } });
  if (deleted.count === 0) throw notFound('החשבון לא מחובר');
  await audit({ actor: user, action: 'SSO_UNLINKED', entityType: 'User', entityId: user.id, details: { provider } });
  return listIdentities(user);
}
