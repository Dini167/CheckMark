import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Prisma } from '@prisma/client';
import { signToken } from '../../common/auth';
import { now } from '../../common/clock';
import { AppError, conflict, gone, notFound, unauthorized } from '../../common/errors';
import { prisma } from '../../common/prisma';
import { rateForMonth } from '../../common/salary-rates';
import { hashToken } from '../../common/secure-token';
import type { AcceptInvitationInput, LoginInput, RegisterInput } from './auth.schemas';

const BCRYPT_ROUNDS = 10;

const userWithTeam = {
  id: true,
  name: true,
  email: true,
  role: true,
  hourlyRate: true,
  team: { select: { id: true, name: true, joinCode: true, leaderId: true } },
  organization: { select: { id: true, name: true } },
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
    return user.id;
  });

  return buildAuthResponse(userId);
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Same message for unknown email and wrong password — don't reveal which emails exist.
  const valid = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !valid) throw unauthorized('אימייל או סיסמה שגויים', 'INVALID_CREDENTIALS');
  return buildAuthResponse(user.id);
}

export async function getMe(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userWithTeam });
  if (!user) throw notFound();
  return toPublicUser(user, await rateForMonth(user));
}

async function buildAuthResponse(userId: number) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userWithTeam });
  return { token: signToken(user), user: toPublicUser(user, await rateForMonth(user)) };
}
