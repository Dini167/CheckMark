// תוספת של Claude: לוגיקת ההיעדרויות. יתרת החופשה מחושבת מהבקשות שאושרו, ולא נשמרת בנפרד — כך היא תמיד נכונה.
import type { LeaveType, Prisma } from '@prisma/client';
import { audit } from '../../common/audit';
import type { AuthUser } from '../../common/auth';
import { now } from '../../common/clock';
import { addDays, daysBetween, dbToKey, isWorkDay, keyToDb, todayKey } from '../../common/dates';
import { badRequest, conflict, notFound } from '../../common/errors';
import { emit } from '../../common/events';
import { prisma } from '../../common/prisma';
import { getTeamMemberIds, getTeamMemberOrThrow, isMonthLocked } from '../../common/team-access';
import type { CreateLeaveInput } from './leave.schemas';

const DEFAULT_VACATION_DAYS = 12;
const MAX_RANGE_DAYS = 60;
const MAX_DAYS_BACK = 31;

const include = {
  user: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
} satisfies Prisma.LeaveRequestInclude;
type LeaveRow = Prisma.LeaveRequestGetPayload<{ include: typeof include }>;

function toDto(r: LeaveRow) {
  return {
    id: r.id,
    user: r.user,
    type: r.type,
    fromDate: dbToKey(r.fromDate),
    toDate: dbToKey(r.toDate),
    workDays: r.workDays,
    note: r.note,
    status: r.status,
    reviewedBy: r.reviewedBy,
    reviewedAt: r.reviewedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

/** Work days in a range: not weekends and not the team's non-working days (holidays, company vacation). */
export async function countLeaveWorkDays(teamId: number | null, fromKey: string, toKey: string): Promise<number> {
  const closed =
    teamId === null
      ? new Set<string>()
      : new Set(
          (
            await prisma.nonWorkingDay.findMany({
              where: { teamId, date: { gte: keyToDb(fromKey), lte: keyToDb(toKey) } },
              select: { date: true },
            })
          ).map((d) => dbToKey(d.date)),
        );
  return daysBetween(fromKey, toKey).filter((key) => isWorkDay(key) && !closed.has(key)).length;
}

export async function vacationBalance(userId: number, year: number) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { vacationDaysPerYear: true, organization: { select: { vacationDaysPerYear: true } } },
  });
  const entitlement = user.vacationDaysPerYear ?? user.organization?.vacationDaysPerYear ?? DEFAULT_VACATION_DAYS;
  const requests = await prisma.leaveRequest.groupBy({
    by: ['status'],
    where: {
      userId,
      type: 'VACATION',
      status: { in: ['APPROVED', 'PENDING'] },
      fromDate: { gte: keyToDb(`${year}-01-01`), lte: keyToDb(`${year}-12-31`) },
    },
    _sum: { workDays: true },
  });
  const sum = (status: 'APPROVED' | 'PENDING') => requests.find((r) => r.status === status)?._sum.workDays ?? 0;
  const used = sum('APPROVED');
  return { year, entitlement, used, pending: sum('PENDING'), remaining: entitlement - used };
}

/** A locked month is final for payroll — absences inside it cannot change. */
async function assertNotLocked(teamId: number | null, fromKey: string, toKey: string) {
  if ((await isMonthLocked(teamId, fromKey)) || (await isMonthLocked(teamId, toKey))) {
    throw conflict('החודש נעול לשכר — לא ניתן לשנות בו היעדרויות', 'MONTH_LOCKED');
  }
}

async function overlapping(userId: number, fromKey: string, toKey: string, exceptId?: number) {
  return prisma.leaveRequest.findFirst({
    where: {
      userId,
      status: { in: ['PENDING', 'APPROVED'] },
      fromDate: { lte: keyToDb(toKey) },
      toDate: { gte: keyToDb(fromKey) },
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
  });
}

/** Vacation must fit the balance, counting requests that are still waiting. */
async function checkBalance(userId: number, type: LeaveType, year: number, workDays: number, exceptPendingDays = 0) {
  if (type !== 'VACATION') return;
  const balance = await vacationBalance(userId, year);
  const available = balance.remaining - (balance.pending - exceptPendingDays);
  if (workDays > available) {
    throw conflict(
      `אין מספיק ימי חופשה: נשארו ${Math.max(0, available)} ימים, והבקשה היא ל־${workDays}`,
      'INSUFFICIENT_BALANCE',
    );
  }
}

export async function listMine(user: AuthUser, year = Number(todayKey().slice(0, 4))) {
  const requests = await prisma.leaveRequest.findMany({
    where: { userId: user.id, fromDate: { gte: keyToDb(`${year}-01-01`), lte: keyToDb(`${year}-12-31`) } },
    include,
    orderBy: { fromDate: 'desc' },
  });
  return { balance: await vacationBalance(user.id, year), requests: requests.map(toDto) };
}

export async function create(user: AuthUser, input: CreateLeaveInput) {
  if (user.teamId === null) throw badRequest('רק עובד בצוות יכול לבקש היעדרות', 'NO_TEAM');
  const today = todayKey();
  if (input.fromDate < addDays(today, -MAX_DAYS_BACK)) {
    throw badRequest(`אפשר לבקש היעדרות עד ${MAX_DAYS_BACK} ימים אחורה`, 'TOO_FAR_BACK');
  }
  if (daysBetween(input.fromDate, input.toDate).length > MAX_RANGE_DAYS) {
    throw badRequest(`בקשה אחת יכולה לכסות עד ${MAX_RANGE_DAYS} ימים`, 'RANGE_TOO_LARGE');
  }
  await assertNotLocked(user.teamId, input.fromDate, input.toDate);
  const workDays = await countLeaveWorkDays(user.teamId, input.fromDate, input.toDate);
  if (workDays === 0) throw badRequest('אין ימי עבודה בטווח שנבחר', 'NO_WORK_DAYS');
  if (await overlapping(user.id, input.fromDate, input.toDate)) {
    throw conflict('כבר קיימת בקשת היעדרות לחלק מהימים האלה', 'LEAVE_OVERLAP');
  }
  await checkBalance(user.id, input.type, Number(input.fromDate.slice(0, 4)), workDays);

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.leaveRequest.create({
      data: {
        userId: user.id,
        type: input.type,
        fromDate: keyToDb(input.fromDate),
        toDate: keyToDb(input.toDate),
        workDays,
        note: input.note || null,
      },
      include,
    });
    await audit(
      {
        actor: user,
        action: 'LEAVE_REQUESTED',
        entityType: 'LeaveRequest',
        entityId: row.id,
        details: { type: input.type, fromDate: input.fromDate, toDate: input.toDate, workDays },
      },
      tx,
    );
    return row;
  });
  await emit('requestSubmitted', { userId: user.id, teamId: user.teamId, kind: 'LEAVE' });
  return toDto(created);
}

/** An employee may cancel a request that was not answered yet. */
export async function cancel(user: AuthUser, id: number) {
  const deleted = await prisma.leaveRequest.deleteMany({ where: { id, userId: user.id, status: 'PENDING' } });
  if (deleted.count === 0) throw notFound('הבקשה לא נמצאה, או שכבר טופלה');
  await audit({ actor: user, action: 'LEAVE_CANCELLED', entityType: 'LeaveRequest', entityId: id });
}

export async function listTeam(leader: AuthUser, status?: 'PENDING' | 'APPROVED' | 'REJECTED') {
  const requests = await prisma.leaveRequest.findMany({
    where: { userId: { in: await getTeamMemberIds(leader.teamId) }, ...(status ? { status } : {}) },
    include,
    orderBy: [{ status: 'asc' }, { fromDate: 'desc' }],
    take: 200,
  });
  return Promise.all(
    requests.map(async (r) => ({ ...toDto(r), balance: await vacationBalance(r.userId, r.fromDate.getUTCFullYear()) })),
  );
}

export async function review(leader: AuthUser, id: number, decision: 'APPROVED' | 'REJECTED') {
  const request = await prisma.leaveRequest.findFirst({
    where: { id, userId: { in: await getTeamMemberIds(leader.teamId) } },
  });
  if (!request) throw notFound('הבקשה לא נמצאה');
  if (request.status !== 'PENDING') throw conflict('הבקשה כבר טופלה', 'ALREADY_REVIEWED');
  await assertNotLocked(leader.teamId, dbToKey(request.fromDate), dbToKey(request.toDate));
  if (decision === 'APPROVED') {
    // the balance may have changed since the request was sent
    await checkBalance(
      request.userId,
      request.type,
      request.fromDate.getUTCFullYear(),
      request.workDays,
      request.workDays,
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.leaveRequest.update({
      where: { id },
      data: { status: decision, reviewedById: leader.id, reviewedAt: now() },
      include,
    });
    await audit(
      {
        actor: leader,
        action: `LEAVE_${decision}`,
        entityType: 'LeaveRequest',
        entityId: id,
        details: { employeeId: request.userId },
      },
      tx,
    );
    return row;
  });
  return toDto(updated);
}

export async function setEntitlement(leader: AuthUser, memberId: number, days: number | null) {
  const member = await getTeamMemberOrThrow(leader, memberId);
  await prisma.user.update({ where: { id: member.id }, data: { vacationDaysPerYear: days } });
  await audit({
    actor: leader,
    action: 'VACATION_ENTITLEMENT_CHANGED',
    entityType: 'User',
    entityId: member.id,
    details: { days },
  });
  return vacationBalance(member.id, Number(todayKey().slice(0, 4)));
}
