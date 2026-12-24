import type { PayrollSnapshot, Role } from '@prisma/client';
import type { AuthUser } from '../../common/auth';
import { audit } from '../../common/audit'; // תוספת של Claude
import { addMonths, currentMonthKey, dateKey, dbToKey, keyToDb, monthRange, parseMonthKey, toMonthKey } from '../../common/dates';
import { badRequest, conflict, notFound } from '../../common/errors';
import { prisma } from '../../common/prisma';
import { rateForMonth, ratesForMonth } from '../../common/salary-rates';
import { getSessions } from '../../common/worktime';
import { absencesForMonth, NO_ABSENCES, type Absences } from '../leave/leave.absences'; // תוספת של Claude
import { DEFAULT_PAY_POLICY, type PayPolicy } from './pay-policy';
import { CONTENT_TYPES, lockedPayrollRows, renderPayroll, type ExportFormat } from './salary.export';
import { calculatePay, leaderBonus, type PaySummary } from './salary.calculator';

interface PayUser {
  id: number;
  name: string;
  role: Role;
  hourlyRate: { toNumber(): number } | null;
}

function fromSnapshot(s: PayrollSnapshot): PaySummary {
  const n = (d: { toNumber(): number }) => d.toNumber();
  const hourlyRate = s.hourlyRate === null ? null : n(s.hourlyRate);
  const missing = hourlyRate === null;
  return {
    salary: hourlyRate,
    salaryMissing: missing,
    workedDays: 0,
    regularHours: n(s.regularHours),
    overtimeHours: n(s.overtimeHours),
    overtime125Hours: n(s.overtime125Hours),
    overtime150Hours: n(s.overtime150Hours),
    restDayHours: n(s.restDayHours),
    basePay: missing ? null : n(s.basePay),
    overtimePay: missing ? null : n(s.overtimePay),
    restDayPay: missing ? null : n(s.restDayPay),
    bonus: missing ? null : n(s.bonus),
    total: missing ? null : n(s.total),
  };
}

// תוספת של Claude: ימי ההיעדרות שנשמרו בנעילה
function absencesFromSnapshot(s: PayrollSnapshot): Absences {
  return {
    vacationDays: s.vacationDays,
    reserveDutyDays: s.reserveDutyDays,
    unpaidLeaveDays: s.unpaidLeaveDays,
    sickDays: s.sickDays,
  };
}

async function teamMembers(teamId: number | null): Promise<PayUser[]> {
  return prisma.user.findMany({
    where: { teamId: teamId ?? -1 },
    select: { id: true, name: true, role: true, hourlyRate: true },
    orderBy: { name: 'asc' },
  });
}

/**
 * תוספת של Claude: מה שהחישוב צריך מעבר לשעות — הגדרות השכר של הארגון והחגים של הצוות באותו חודש.
 */
async function payContext(teamId: number | null, monthKey: string): Promise<{ policy: PayPolicy; holidays: Set<string> }> {
  if (teamId === null) return { policy: DEFAULT_PAY_POLICY, holidays: new Set() };
  const { from, to } = monthRange(monthKey);
  const [team, holidays] = await Promise.all([
    prisma.team.findUnique({ where: { id: teamId }, select: { organization: { select: { workWeek: true, shortDay: true } } } }),
    prisma.nonWorkingDay.findMany({
      where: { teamId, type: 'HOLIDAY', date: { gte: keyToDb(from), lte: keyToDb(to) } },
      select: { date: true },
    }),
  ]);
  return {
    policy: team?.organization ?? DEFAULT_PAY_POLICY,
    holidays: new Set(holidays.map((h) => dbToKey(h.date))),
  };
}

/** Live (unlocked) pay for every member of a team, including the leader's bonus. */
async function computeTeam(teamId: number | null, monthKey: string) {
  const members = await teamMembers(teamId);
  const { from, to } = monthRange(monthKey);
  const sessions = await getSessions(
    members.map((m) => m.id),
    from,
    to,
  );
  const sessionsOf = (id: number) => sessions.filter((s) => s.userId === id);
  const rates = await ratesForMonth(members, monthKey);
  const rateOf = (u: PayUser) => rates.get(u.id) ?? null;
  const { policy, holidays } = await payContext(teamId, monthKey);
  const payOf = (u: PayUser, bonus = 0) => calculatePay(sessionsOf(u.id), rateOf(u), bonus, policy, holidays);

  const employees = members.filter((m) => m.role === 'EMPLOYEE');
  const employeePay = new Map(employees.map((m) => [m.id, payOf(m)]));
  const bonus = leaderBonus([...employeePay.values()].map((p) => p.total));
  const absences = await absencesForMonth(teamId, members.map((m) => m.id), monthKey); // תוספת של Claude

  return members.map((m) => ({
    user: m,
    pay: m.role === 'TEAM_LEADER' ? payOf(m, bonus) : employeePay.get(m.id)!,
    absences: absences.get(m.id) ?? NO_ABSENCES,
  }));
}

async function isLocked(teamId: number | null, monthKey: string) {
  if (teamId === null) return false;
  const { year, month } = parseMonthKey(monthKey);
  return (await prisma.monthLock.findUnique({ where: { teamId_year_month: { teamId, year, month } } })) !== null;
}

async function payForUser(
  user: AuthUser,
  monthKey: string,
): Promise<PaySummary & { isLocked: boolean; absences: Absences }> {
  const { year, month } = parseMonthKey(monthKey);
  if (await isLocked(user.teamId, monthKey)) {
    const snapshot = await prisma.payrollSnapshot.findUnique({
      where: { userId_year_month: { userId: user.id, year, month } },
    });
    if (snapshot) return { ...fromSnapshot(snapshot), isLocked: true, absences: absencesFromSnapshot(snapshot) };
  }

  if (user.role === 'TEAM_LEADER') {
    const me = (await computeTeam(user.teamId, monthKey)).find((t) => t.user.id === user.id)!;
    return { ...me.pay, isLocked: false, absences: me.absences };
  }

  const me = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { id: true, name: true, role: true, hourlyRate: true },
  });
  const { from, to } = monthRange(monthKey);
  const { policy, holidays } = await payContext(user.teamId, monthKey);
  const sessions = await getSessions(user.id, from, to);
  const absences = (await absencesForMonth(user.teamId, [user.id], monthKey)).get(user.id) ?? NO_ABSENCES;
  return { ...calculatePay(sessions, await rateForMonth(me, monthKey), 0, policy, holidays), isLocked: false, absences };
}

export async function getMySalary(user: AuthUser, monthKey = currentMonthKey()) {
  const pay = await payForUser(user, monthKey);
  return { month: monthKey, ...pay, isCurrentMonth: monthKey === currentMonthKey() };
}

export async function getMyHistory(user: AuthUser) {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true } });
  const firstSession = await prisma.attendanceSession.findFirst({
    where: { userId: user.id },
    orderBy: { workDate: 'asc' },
    select: { workDate: true },
  });
  const startDate = firstSession && firstSession.workDate < me.createdAt ? firstSession.workDate : me.createdAt;
  const first = dateKey(startDate).slice(0, 7);

  const months: string[] = [];
  for (let m = currentMonthKey(); m >= first && months.length < 24; m = addMonths(m, -1)) months.push(m);

  const history = [];
  for (const m of months) history.push(await getMySalary(user, m));
  return history;
}

export async function getTeamPayroll(leader: AuthUser, monthKey = currentMonthKey()) {
  return payrollForTeam(leader.teamId, leader.id, monthKey);
}

/** תוספת של Claude: השכר של צוות אחד — לראש הצוות, ולמנהל הארגון שרואה את כל הצוותים. */
export async function payrollForTeam(teamId: number | null, leaderId: number, monthKey = currentMonthKey()) {
  const locked = await isLocked(teamId, monthKey);
  let rows: { user: PayUser; pay: PaySummary; absences: Absences }[];

  if (locked) {
    const { year, month } = parseMonthKey(monthKey);
    const members = await teamMembers(teamId);
    const snapshots = await prisma.payrollSnapshot.findMany({ where: { teamId: teamId!, year, month } });
    rows = members.flatMap((m) => {
      const snap = snapshots.find((s) => s.userId === m.id);
      return snap ? [{ user: m, pay: fromSnapshot(snap), absences: absencesFromSnapshot(snap) }] : [];
    });
  } else {
    rows = await computeTeam(teamId, monthKey);
  }

  const employeesTotal = rows
    .filter((r) => r.user.role === 'EMPLOYEE')
    .reduce((sum, r) => sum + (r.pay.total ?? 0), 0);
  const leaderRow = rows.find((r) => r.user.id === leaderId);
  const teamTotal = rows.reduce((sum, r) => sum + (r.pay.total ?? 0), 0);

  return {
    month: monthKey,
    isLocked: locked,
    members: rows.map((r) => ({
      month: monthKey,
      user: { id: r.user.id, name: r.user.name },
      role: r.user.role,
      ...r.pay,
      absences: r.absences,
      isLocked: locked,
      isCurrentMonth: monthKey === currentMonthKey(),
    })),
    employeesTotal: Math.round(employeesTotal * 100) / 100,
    leaderBonus: leaderRow?.pay.bonus ?? 0,
    teamTotal: Math.round(teamTotal * 100) / 100,
    membersMissingSalary: rows.filter((r) => r.pay.salaryMissing).length,
  };
}

export async function lockMonth(leader: AuthUser, monthKey: string) {
  if (leader.teamId === null) throw notFound('אינך משויך/ת לצוות');
  if (await isLocked(leader.teamId, monthKey)) throw conflict('החודש כבר נעול', 'ALREADY_LOCKED');
  await lockTeamMonth(leader.teamId, leader, monthKey);
  return getTeamPayroll(leader, monthKey);
}

/** תוספת של Claude: נעילת חודש לצוות אחד — שומרת צילום של השכר, שלא ישתנה גם אם התעריף ישתנה. */
export async function lockTeamMonth(teamId: number, actor: AuthUser, monthKey: string) {
  if (monthKey >= currentMonthKey()) throw badRequest('אפשר לנעול רק חודש שהסתיים', 'MONTH_NOT_ENDED');
  const { year, month } = parseMonthKey(monthKey);
  const rows = await computeTeam(teamId, monthKey);

  await prisma.$transaction([
    prisma.monthLock.create({ data: { teamId, year, month, lockedById: actor.id } }),
    prisma.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        teamId,
        actorId: actor.id,
        actorName: actor.name,
        action: 'MONTH_LOCKED',
        entityType: 'MonthLock',
        details: { month: monthKey },
      },
    }),
    ...rows.map((r) =>
      prisma.payrollSnapshot.create({
        data: {
          userId: r.user.id,
          teamId,
          year,
          month,
          hourlyRate: r.pay.salary,
          regularHours: r.pay.regularHours,
          overtimeHours: r.pay.overtimeHours,
          overtime125Hours: r.pay.overtime125Hours,
          overtime150Hours: r.pay.overtime150Hours,
          restDayHours: r.pay.restDayHours,
          basePay: r.pay.basePay ?? 0,
          overtimePay: r.pay.overtimePay ?? 0,
          restDayPay: r.pay.restDayPay ?? 0,
          bonus: r.pay.bonus ?? 0,
          total: r.pay.total ?? 0,
          ...r.absences,
        },
      }),
    ),
  ]);
}

export { isLocked as isTeamMonthLocked };

export async function listLocks(leader: AuthUser) {
  const locks = await prisma.monthLock.findMany({
    where: { teamId: leader.teamId ?? -1 },
    include: { lockedBy: { select: { id: true, name: true } } },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
  });
  return locks.map((l) => ({
    month: toMonthKey(l.year, l.month),
    lockedAt: l.lockedAt.toISOString(),
    lockedBy: l.lockedBy,
  }));
}

// תוספת של Claude: ייצוא השכר של הצוות. רק חודש נעול, כדי שהקובץ יהיה זהה למה שאושר.
export async function exportTeamPayroll(leader: AuthUser, monthKey: string, format: ExportFormat) {
  if (leader.teamId === null) throw notFound('אינך משויך/ת לצוות');
  if (!(await isLocked(leader.teamId, monthKey))) {
    throw conflict('יש לנעול את החודש לפני הייצוא, כדי שהקובץ יהיה סופי', 'MONTH_NOT_LOCKED');
  }
  const rows = await lockedPayrollRows([leader.teamId], monthKey);
  return {
    body: await renderPayroll(rows, format, `שכר ${monthKey}`),
    filename: `payroll-${monthKey}.${format}`,
    contentType: CONTENT_TYPES[format],
  };
}
