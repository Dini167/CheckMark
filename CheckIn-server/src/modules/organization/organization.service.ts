// תוספת של Claude: לוגיקת הארגון. כל פעולה מוגבלת לארגון של המנהל המחובר.
import type { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/auth';
import { now } from '../../common/clock';
import { env } from '../../config/env';
import { conflict, notFound } from '../../common/errors';
import { sendEmail } from '../../common/mailer';
import { prisma } from '../../common/prisma';
import { createSecureToken } from '../../common/secure-token';
import type { z } from '../../common/zod';
import type { createInvitationSchema, updateOrganizationSchema } from './organization.schemas';

const INVITATION_DAYS = 7;
const ROLE_NAMES = { TEAM_LEADER: 'ראש צוות', ORG_ADMIN: 'מנהל ארגון' } as const;

/** Org admins always belong to an organization; this narrows the type and guards bad data. */
export function organizationIdOf(admin: AuthUser): number {
  if (admin.organizationId === null) throw notFound('אינך משויך/ת לארגון');
  return admin.organizationId;
}

export async function getOrganization(admin: AuthUser) {
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationIdOf(admin) },
    include: {
      teams: {
        include: { leader: { select: { id: true, name: true } }, _count: { select: { members: true } } },
        orderBy: { name: 'asc' },
      },
      users: { where: { role: 'ORG_ADMIN' }, select: { id: true, name: true }, orderBy: { name: 'asc' } },
    },
  });
  return {
    id: organization.id,
    name: organization.name,
    workWeek: organization.workWeek,
    shortDay: organization.shortDay,
    teams: organization.teams.map((t) => ({
      id: t.id,
      name: t.name,
      joinCode: t.joinCode,
      leader: t.leader,
      memberCount: t._count.members,
    })),
    admins: organization.users,
  };
}

export async function updateOrganization(admin: AuthUser, input: z.infer<typeof updateOrganizationSchema>) {
  await prisma.organization.update({ where: { id: organizationIdOf(admin) }, data: input });
  return getOrganization(admin);
}

const invitationInclude = { invitedBy: { select: { id: true, name: true } } } satisfies Prisma.InvitationInclude;
type InvitationRow = Prisma.InvitationGetPayload<{ include: typeof invitationInclude }>;

function toDto(i: InvitationRow) {
  const status = i.acceptedAt ? 'ACCEPTED' : i.expiresAt <= now() ? 'EXPIRED' : 'PENDING';
  return {
    id: i.id,
    email: i.email,
    role: i.role as 'TEAM_LEADER' | 'ORG_ADMIN',
    teamName: i.teamName,
    hourlyRate: i.hourlyRate === null ? null : i.hourlyRate.toNumber(),
    status: status as 'PENDING' | 'ACCEPTED' | 'EXPIRED',
    expiresAt: i.expiresAt.toISOString(),
    createdAt: i.createdAt.toISOString(),
    invitedBy: i.invitedBy,
  };
}

export async function listInvitations(admin: AuthUser) {
  const rows = await prisma.invitation.findMany({
    where: { organizationId: organizationIdOf(admin) },
    include: invitationInclude,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return rows.map(toDto);
}

/** Creates an invitation link (valid for 7 days) and emails it when email is configured. */
export async function createInvitation(admin: AuthUser, input: z.infer<typeof createInvitationSchema>) {
  const organizationId = organizationIdOf(admin);
  if (await prisma.user.findUnique({ where: { email: input.email } })) {
    throw conflict('כתובת האימייל כבר רשומה במערכת', 'EMAIL_TAKEN');
  }

  const { token, hash } = createSecureToken();
  const invitation = await prisma.$transaction(async (tx) => {
    // הזמנה חדשה לאותו אימייל מבטלת הזמנות קודמות שעוד לא נוצלו
    await tx.invitation.deleteMany({ where: { organizationId, email: input.email, acceptedAt: null } });
    return tx.invitation.create({
      data: {
        organizationId,
        email: input.email,
        role: input.role,
        teamName: input.role === 'TEAM_LEADER' ? input.teamName : null,
        hourlyRate: input.role === 'TEAM_LEADER' ? (input.hourlyRate ?? null) : null,
        tokenHash: hash,
        expiresAt: new Date(now().getTime() + INVITATION_DAYS * 24 * 60 * 60 * 1000),
        invitedById: admin.id,
      },
      include: { ...invitationInclude, organization: { select: { name: true } } },
    });
  });

  const inviteUrl = `${env.APP_URL.replace(/\/$/, '')}/invite/${token}`;
  const emailSent = await sendEmail({
    to: input.email,
    subject: `הוזמנת להצטרף ל־${invitation.organization.name} ב־CheckIn`,
    text:
      `שלום,\n\n${admin.name} הזמין/ה אותך להצטרף ל־${invitation.organization.name} בתור ${ROLE_NAMES[input.role]}.\n` +
      `${input.role === 'TEAM_LEADER' ? `הצוות שלך: ${input.teamName}\n` : ''}` +
      `\nלהצטרפות: ${inviteUrl}\n\nהקישור בתוקף ${INVITATION_DAYS} ימים.`,
  });

  return { ...toDto(invitation), inviteUrl, emailSent };
}

export async function revokeInvitation(admin: AuthUser, id: number) {
  const deleted = await prisma.invitation.deleteMany({
    where: { id, organizationId: organizationIdOf(admin), acceptedAt: null },
  });
  if (deleted.count === 0) throw notFound('ההזמנה לא נמצאה, או שכבר נוצלה');
}
