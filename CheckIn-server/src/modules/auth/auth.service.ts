import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import type { Prisma } from '@prisma/client';
import { appUrl } from '../../config/env';
import { audit } from '../../common/audit';
import { signToken, type AuthUser } from '../../common/auth';
import { now } from '../../common/clock';
import { AppError, badRequest, conflict, gone, notFound, unauthorized } from '../../common/errors';
import { sendEmail } from '../../common/mailer';
import { prisma } from '../../common/prisma';
import { rateForMonth } from '../../common/salary-rates';
import { decryptSecret, encryptSecret } from '../../common/secret-box';
import { createSecureToken, hashToken } from '../../common/secure-token';
import type { z } from '../../common/zod';
import type {
  AcceptInvitationInput,
  changePasswordSchema,
  LoginInput,
  RegisterInput,
  resetPasswordSchema,
} from './auth.schemas';

// קודים מאפליקציית אימות מתחלפים כל 30 שניות; מקבלים גם את הקוד הקודם והבא, בגלל הפרשי שעונים
authenticator.options = { window: 1 };

const BCRYPT_ROUNDS = 10;

const userWithTeam = {
  id: true,
  name: true,
  email: true,
  role: true,
  hourlyRate: true,
  team: { select: { id: true, name: true, joinCode: true, leaderId: true } },
  organization: { select: { id: true, name: true } },
  twoFactorEnabled: true,
} satisfies Prisma.UserSelect;

type UserWithTeam = Prisma.UserGetPayload<{ select: typeof userWithTeam }>;

/** The only user shape ever returned by the API — never includes passwordHash. */
export function toPublicUser(user: UserWithTeam, salary: number | null) {
  const isLeader = user.team?.leaderId === user.id;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    salary, // the rate in effect this month
    team: user.team
      ? { id: user.team.id, name: user.team.name, ...(isLeader ? { joinCode: user.team.joinCode } : {}) }
      : null,
    organization: user.organization,
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

export async function generateJoinCode(tx: Prisma.TransactionClient): Promise<string> {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = 'TEAM-';
    for (let i = 0; i < 5; i++) code += alphabet[randomInt(alphabet.length)];
    const exists = await tx.team.findUnique({ where: { joinCode: code } });
    if (!exists) return code;
  }
  throw new AppError(500, 'JOIN_CODE_FAILED', 'לא ניתן היה ליצור קוד צוות');
}

export async function register(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw conflict('כתובת האימייל כבר רשומה במערכת', 'EMAIL_TAKEN');

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const userId = await prisma.$transaction(async (tx) => {
    // תוספת של Claude: פתיחת ארגון — הנרשם הופך למנהל הארגון
    if (input.role === 'ORG_ADMIN') {
      const organization = await tx.organization.create({
        data: { name: input.organizationName, ...(input.workWeek ? { workWeek: input.workWeek } : {}) },
      });
      const admin = await tx.user.create({
        data: { name: input.name, email: input.email, passwordHash, role: 'ORG_ADMIN', organizationId: organization.id },
      });
      await audit(
        { actor: { ...admin, teamId: null }, action: 'ORGANIZATION_CREATED', entityType: 'Organization', entityId: organization.id },
        tx,
      );
      return admin.id;
    }

    const team = await tx.team.findUnique({ where: { joinCode: input.joinCode } });
    if (!team) throw notFound('קוד הצוות לא נמצא — בדקו אותו מול ראש הצוות');
    const employee = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'EMPLOYEE',
        teamId: team.id,
        organizationId: team.organizationId,
      },
    });
    return employee.id;
  });

  return buildAuthResponse(userId);
}

// תוספת של Claude: הזמנות לארגון

/** A valid (not used, not expired) invitation, or a clear error. */
async function findOpenInvitation(token: string) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { organization: { select: { name: true } } },
  });
  if (!invitation) throw notFound('ההזמנה לא נמצאה. בקשו ממנהל הארגון קישור חדש');
  if (invitation.acceptedAt) throw conflict('ההזמנה כבר נוצלה. אפשר להתחבר עם האימייל והסיסמה', 'INVITATION_USED');
  if (invitation.expiresAt <= now()) throw gone('תוקף ההזמנה פג. בקשו ממנהל הארגון הזמנה חדשה', 'INVITATION_EXPIRED');
  return invitation;
}

export async function previewInvitation(token: string) {
  const invitation = await findOpenInvitation(token);
  return {
    organizationName: invitation.organization.name,
    email: invitation.email,
    role: invitation.role as 'TEAM_LEADER' | 'ORG_ADMIN',
    teamName: invitation.teamName,
    expiresAt: invitation.expiresAt.toISOString(),
  };
}

/** Creates the invited user; a team leader also gets a new team in the organization. */
export async function acceptInvitation(input: AcceptInvitationInput) {
  const invitation = await findOpenInvitation(input.token);
  const existing = await prisma.user.findUnique({ where: { email: invitation.email } });
  if (existing) throw conflict('כתובת האימייל כבר רשומה במערכת', 'EMAIL_TAKEN');
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const userId = await prisma.$transaction(async (tx) => {
    // מסמנים קודם שההזמנה נוצלה, ובתנאי שעוד לא נוצלה — כך שתי לחיצות מקבילות לא ייצרו שני משתמשים
    const claimed = await tx.invitation.updateMany({
      where: { id: invitation.id, acceptedAt: null },
      data: { acceptedAt: now() },
    });
    if (claimed.count === 0) throw conflict('ההזמנה כבר נוצלה', 'INVITATION_USED');

    const user = await tx.user.create({
      data: {
        name: input.name,
        email: invitation.email,
        passwordHash,
        role: invitation.role,
        hourlyRate: invitation.hourlyRate,
        organizationId: invitation.organizationId,
      },
    });
    if (invitation.role === 'TEAM_LEADER') {
      const team = await tx.team.create({
        data: {
          name: invitation.teamName ?? `הצוות של ${input.name}`,
          joinCode: await generateJoinCode(tx),
          leaderId: user.id,
          organizationId: invitation.organizationId,
        },
      });
      await tx.user.update({ where: { id: user.id }, data: { teamId: team.id } });
    }
    await audit(
      {
        actor: { id: user.id, name: user.name, teamId: null, organizationId: invitation.organizationId },
        action: 'INVITATION_ACCEPTED',
        entityType: 'User',
        entityId: user.id,
        details: { role: invitation.role, email: invitation.email },
      },
      tx,
    );
    return user.id;
  });

  return buildAuthResponse(userId);
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Same message for unknown email and wrong password — don't reveal which emails exist.
  const valid = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !valid) throw unauthorized('אימייל או סיסמה שגויים', 'INVALID_CREDENTIALS');
  // תוספת של Claude: אימות דו־שלבי — נבדק רק אחרי סיסמה נכונה, כדי לא לחשוף למי הוא מופעל
  checkSecondFactor(user, input.code);
  return buildAuthResponse(user.id);
}

/** תוספת של Claude: managers who turned on two-factor login need the code on every login (password or Google/Microsoft). */
export function checkSecondFactor(user: { twoFactorEnabled: boolean; twoFactorSecret: string | null }, code?: string) {
  if (!user.twoFactorEnabled || !user.twoFactorSecret) return;
  if (!code) throw unauthorized('יש להזין את הקוד מאפליקציית האימות', 'TWO_FACTOR_REQUIRED');
  if (!authenticator.verify({ token: code, secret: decryptSecret(user.twoFactorSecret) })) {
    throw unauthorized('הקוד שגוי או שפג תוקפו', 'TWO_FACTOR_INVALID');
  }
}

export async function getMe(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userWithTeam });
  if (!user) throw notFound();
  return toPublicUser(user, await rateForMonth(user));
}

export async function buildAuthResponse(userId: number) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userWithTeam });
  return { token: signToken(user), user: toPublicUser(user, await rateForMonth(user)) };
}

// תוספת של Claude: שכחתי סיסמה, החלפת סיסמה ואימות דו־שלבי

const RESET_MINUTES = 60;

/** Always answers the same, so nobody can find out which emails are registered. */
export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return { ok: true as const };

  const { token, hash } = createSecureToken();
  await prisma.$transaction([
    prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordReset.create({
      data: { userId: user.id, tokenHash: hash, expiresAt: new Date(now().getTime() + RESET_MINUTES * 60_000) },
    }),
  ]);
  await sendEmail({
    to: email,
    subject: 'איפוס סיסמה ל־CheckIn',
    text:
      `שלום,\n\nביקשת לאפס את הסיסמה. לבחירת סיסמה חדשה:\n${appUrl}/reset-password/${token}\n\n` +
      `הקישור בתוקף ${RESET_MINUTES} דקות. אם לא ביקשת איפוס, אפשר להתעלם מהמייל.`,
  });
  return { ok: true as const };
}

async function setPassword(userId: number, newPassword: string, tx: Prisma.TransactionClient) {
  // משווים לזמן שבטוקן (iat), שנקבע לפי השעון האמיתי — ולכן גם כאן השעון האמיתי ולא now()
  const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  await tx.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS), passwordChangedAt: changedAt },
  });
}

export async function resetPassword(input: z.infer<typeof resetPasswordSchema>) {
  const reset = await prisma.passwordReset.findUnique({
    where: { tokenHash: hashToken(input.token) },
    include: { user: { select: { id: true, name: true, teamId: true, organizationId: true } } },
  });
  if (!reset || reset.usedAt) throw notFound('הקישור לא תקין או שכבר נוצל. אפשר לבקש קישור חדש');
  if (reset.expiresAt <= now()) throw gone('תוקף הקישור פג. אפשר לבקש קישור חדש', 'RESET_EXPIRED');

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: now() } });
    if (claimed.count === 0) throw notFound('הקישור כבר נוצל');
    await setPassword(reset.userId, input.password, tx);
    await audit({ actor: reset.user, action: 'PASSWORD_RESET', entityType: 'User', entityId: reset.userId }, tx);
  });
  return { ok: true as const };
}

/** Changes the password and returns a fresh login; every older login is revoked. */
export async function changePassword(user: AuthUser, input: z.infer<typeof changePasswordSchema>) {
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(input.currentPassword, row.passwordHash))) {
    throw unauthorized('הסיסמה הנוכחית שגויה', 'INVALID_CREDENTIALS');
  }
  await prisma.$transaction(async (tx) => {
    await setPassword(user.id, input.newPassword, tx);
    await audit({ actor: user, action: 'PASSWORD_CHANGED', entityType: 'User', entityId: user.id }, tx);
  });
  return buildAuthResponse(user.id);
}

/** Starts two-factor setup: a new secret that becomes active only after a correct code. */
export async function setupTwoFactor(user: AuthUser) {
  const secret = authenticator.generateSecret(20); // 160 bits, as RFC 4226 recommends
  await prisma.user.update({ where: { id: user.id }, data: { twoFactorSecret: encryptSecret(secret), twoFactorEnabled: false } });
  return { secret, otpauthUrl: authenticator.keyuri(user.email, 'CheckIn', secret) };
}

export async function enableTwoFactor(user: AuthUser, code: string) {
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { twoFactorSecret: true } });
  if (!row.twoFactorSecret) throw badRequest('יש להתחיל את ההגדרה מחדש', 'TWO_FACTOR_NOT_STARTED');
  if (!authenticator.verify({ token: code, secret: decryptSecret(row.twoFactorSecret) })) {
    throw badRequest('הקוד שגוי. בדקו שהשעה בטלפון מדויקת ונסו שוב', 'TWO_FACTOR_INVALID');
  }
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { twoFactorEnabled: true } });
    await audit({ actor: user, action: 'TWO_FACTOR_ENABLED', entityType: 'User', entityId: user.id }, tx);
  });
  return getMe(user.id);
}

export async function disableTwoFactor(user: AuthUser, password: string) {
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(password, row.passwordHash))) throw unauthorized('הסיסמה שגויה', 'INVALID_CREDENTIALS');
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
    await audit({ actor: user, action: 'TWO_FACTOR_DISABLED', entityType: 'User', entityId: user.id }, tx);
  });
  return getMe(user.id);
}
