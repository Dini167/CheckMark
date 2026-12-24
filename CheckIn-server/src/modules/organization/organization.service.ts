// תוספת של Claude: לוגיקת הארגון. כל פעולה מוגבלת לארגון של המנהל המחובר.
import type { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/auth';
import { audit } from '../../common/audit';
import { now } from '../../common/clock';
import { env } from '../../config/env';
import { badRequest, conflict, notFound } from '../../common/errors';
import { sendEmail } from '../../common/mailer';
import { prisma } from '../../common/prisma';
import { createSecureToken } from '../../common/secure-token';
import type { z } from '../../common/zod';
import type { createInvitationSchema, updateOrganizationSchema } from './organization.schemas';
import { isTeamMonthLocked, lockTeamMonth, payrollForTeam } from '../salary/salary.service';
import { CONTENT_TYPES, lockedPayrollRows, renderPayroll, type ExportFormat } from '../salary/salary.export';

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
    vacationDaysPerYear: organization.vacationDaysPerYear,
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
  await audit({ actor: admin, action: 'ORGANIZATION_UPDATED', entityType: 'Organization', entityId: admin.organizationId!, details: input });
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

  await audit({
    actor: admin,
    action: 'INVITATION_CREATED',
    entityType: 'Invitation',
    entityId: invitation.id,
    details: { email: input.email, role: input.role, teamName: input.teamName ?? null },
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
  await audit({ actor: admin, action: 'INVITATION_REVOKED', entityType: 'Invitation', entityId: id });
}

// שכר בכל הארגון

async function organizationTeams(admin: AuthUser) {
  return prisma.team.findMany({
    where: { organizationId: organizationIdOf(admin) },
    select: { id: true, name: true, leader: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  });
}

/** Pay totals of every team for one month, and whether each month is already locked. */
export async function payrollSummary(admin: AuthUser, monthKey: string) {
  const teams = await organizationTeams(admin);
  const rows = await Promise.all(
    teams.map(async (t) => {
      const payroll = await payrollForTeam(t.id, t.leader.id, monthKey);
      return {
        team: { id: t.id, name: t.name },
        leader: t.leader,
        isLocked: payroll.isLocked,
        memberCount: payroll.members.length,
        membersMissingSalary: payroll.membersMissingSalary,
        teamTotal: payroll.teamTotal,
      };
    }),
  );
  return {
    month: monthKey,
    teams: rows,
    organizationTotal: Math.round(rows.reduce((sum, r) => sum + r.teamTotal, 0) * 100) / 100,
    allLocked: rows.every((r) => r.isLocked),
  };
}

/** Locks the month for every team that is not locked yet. */
export async function lockAllTeams(admin: AuthUser, monthKey: string) {
  const teams = await organizationTeams(admin);
  const open = [];
  for (const t of teams) if (!(await isTeamMonthLocked(t.id, monthKey))) open.push(t);
  if (teams.length === 0) throw badRequest('אין עדיין צוותים בארגון', 'NO_TEAMS');
  if (open.length === 0) throw conflict('החודש כבר נעול בכל הצוותים', 'ALREADY_LOCKED');
  for (const t of open) await lockTeamMonth(t.id, admin, monthKey);
  return payrollSummary(admin, monthKey);
}

/** One payroll file for the whole organization. Every team must be locked first. */
export async function exportPayroll(admin: AuthUser, monthKey: string, format: ExportFormat) {
  const teams = await organizationTeams(admin);
  const unlocked = [];
  for (const t of teams) if (!(await isTeamMonthLocked(t.id, monthKey))) unlocked.push(t.name);
  if (unlocked.length > 0) {
    throw conflict(`יש לנעול את החודש בכל הצוותים לפני הייצוא. עוד לא ננעלו: ${unlocked.join(', ')}`, 'MONTH_NOT_LOCKED');
  }
  const rows = await lockedPayrollRows(teams.map((t) => t.id), monthKey);
  return {
    body: await renderPayroll(rows, format, `שכר ${monthKey}`),
    filename: `payroll-${monthKey}.${format}`,
    contentType: CONTENT_TYPES[format],
  };
}
