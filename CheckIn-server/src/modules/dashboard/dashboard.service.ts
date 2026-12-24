// תוספת של Claude: חישובי לוח המנהלים. הכול מחושב מהנתונים הקיימים — אין טבלה נוספת שצריך לסנכרן.
import type { AuthUser } from '../../common/auth';
import { addMonths, currentMonthKey, keyToDb, monthRange, todayKey } from '../../common/dates';
import { notFound } from '../../common/errors';
import { prisma } from '../../common/prisma';
import { closedSessionMinutes, liveSessionMinutes } from '../../common/worktime';
import { describeDays, loadDayContext } from '../attendance/attendance.days';
import { organizationIdOf } from '../organization/organization.service';
import { payrollForTeam } from '../salary/salary.service';

const TREND_MONTHS = 6;
const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
const percent = (part: number, whole: number) => (whole === 0 ? null : round((part / whole) * 100, 1));

interface Attendance {
  presentDays: number;
  missingDays: number;
  missingExitDays: number;
  excusedDays: number;
}

const EMPTY: Attendance = { presentDays: 0, missingDays: 0, missingExitDays: 0, excusedDays: 0 };

function withRate(a: Attendance) {
  return { ...a, rate: percent(a.presentDays, a.presentDays + a.missingDays) };
}

function addUp(list: Attendance[]): Attendance {
  return list.reduce(
    (sum, a) => ({
      presentDays: sum.presentDays + a.presentDays,
      missingDays: sum.missingDays + a.missingDays,
      missingExitDays: sum.missingExitDays + a.missingExitDays,
      excusedDays: sum.excusedDays + a.excusedDays,
    }),
    EMPTY,
  );
}

/** Day statuses of every member up to today, and minutes worked at home and in the office. */
async function teamActivity(teamId: number, memberIds: number[], monthKey: string) {
  const { from, to: monthEnd } = monthRange(monthKey);
  const today = todayKey();
  const to = monthEnd < today ? monthEnd : today;
  const perUser = new Map<number, Attendance>(memberIds.map((id) => [id, { ...EMPTY }]));
  let homeMinutes = 0;
  let officeMinutes = 0;
  if (from > to) return { perUser, homeMinutes, officeMinutes };

  const [context, users] = await Promise.all([
    loadDayContext(memberIds, teamId, from, to),
    prisma.user.findMany({ where: { id: { in: memberIds } }, select: { id: true, createdAt: true } }),
  ]);

  for (const user of users) {
    const days = describeDays(context.forUser(user.id, user.createdAt), from, to);
    const stats = perUser.get(user.id)!;
    for (const day of days) {
      if (day.status === 'WORKED' || day.status === 'IN_PROGRESS') stats.presentDays++;
      else if (day.status === 'MISSING_EXIT') {
        stats.presentDays++;
        stats.missingExitDays++;
      } else if (day.status === 'MISSING') stats.missingDays++;
      else if (day.status === 'SICK' || day.status === 'LEAVE') stats.excusedDays++;
    }
  }

  const sessions = await prisma.attendanceSession.findMany({
    where: {
      userId: { in: memberIds },
      workDate: { gte: keyToDb(from), lte: keyToDb(to) },
    },
    select: { clockIn: true, clockOut: true, location: true },
  });
  for (const s of sessions) {
    const minutes = s.clockOut ? closedSessionMinutes(s) : liveSessionMinutes(s);
    if (s.location === 'HOME') homeMinutes += minutes;
    else officeMinutes += minutes;
  }
  return { perUser, homeMinutes, officeMinutes };
}

async function pendingRequests(memberIds: number[]) {
  const where = { userId: { in: memberIds }, status: 'PENDING' as const };
  const [corrections, sickNotes, leaveRequests] = await Promise.all([
    prisma.timeCorrection.count({ where }),
    prisma.sickNote.count({ where }),
    prisma.leaveRequest.count({ where }),
  ]);
  return { corrections, sickNotes, leaveRequests };
}

async function costTrend(teams: { id: number; leaderId: number }[], monthKey: string) {
  const months = Array.from({ length: TREND_MONTHS }, (_, i) => addMonths(monthKey, i - TREND_MONTHS + 1));
  const trend = [];
  for (const month of months) {
    const payrolls = await Promise.all(teams.map((t) => payrollForTeam(t.id, t.leaderId, month)));
    trend.push({
      month,
      total: round(payrolls.reduce((sum, p) => sum + p.teamTotal, 0)),
      overtimePay: round(payrolls.flatMap((p) => p.members).reduce((sum, m) => sum + (m.overtimePay ?? 0), 0)),
    });
  }
  return trend;
}

/** Everything one team's dashboard needs, without the cost trend (it is added by the callers). */
async function teamSummary(team: { id: number; name: string; leaderId: number }, monthKey: string) {
  const members = await prisma.user.findMany({
    where: { teamId: team.id },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  const ids = members.map((m) => m.id);
  const [activity, payroll, pending] = await Promise.all([
    teamActivity(team.id, ids, monthKey),
    payrollForTeam(team.id, team.leaderId, monthKey),
    pendingRequests(ids),
  ]);

  const payOf = (id: number) => payroll.members.find((m) => m.user.id === id);
  const memberRows = members.map((m) => {
    const pay = payOf(m.id);
    const stats = activity.perUser.get(m.id) ?? EMPTY;
    return {
      user: m,
      presentDays: stats.presentDays,
      missingDays: stats.missingDays,
      hours: round((pay?.regularHours ?? 0) + (pay?.overtimeHours ?? 0) + (pay?.restDayHours ?? 0)),
      overtimeHours: round(pay?.overtimeHours ?? 0),
    };
  });
  const totalMinutes = activity.homeMinutes + activity.officeMinutes;

  return {
    memberCount: members.length,
    attendance: addUp([...activity.perUser.values()]),
    hours: {
      total: round(memberRows.reduce((sum, m) => sum + m.hours, 0)),
      overtime: round(memberRows.reduce((sum, m) => sum + m.overtimeHours, 0)),
      restDay: round(payroll.members.reduce((sum, m) => sum + m.restDayHours, 0)),
      homeMinutes: activity.homeMinutes,
      totalMinutes,
    },
    pending,
    payrollTotal: payroll.teamTotal,
    members: memberRows,
  };
}

export async function teamDashboard(leader: AuthUser, monthKey = currentMonthKey()) {
  if (leader.teamId === null) throw notFound('אינך משויך/ת לצוות');
  const team = await prisma.team.findUniqueOrThrow({
    where: { id: leader.teamId },
    select: { id: true, name: true, leaderId: true },
  });
  const summary = await teamSummary(team, monthKey);
  const { homeMinutes, totalMinutes, ...hours } = summary.hours;
  return {
    month: monthKey,
    team: { id: team.id, name: team.name },
    memberCount: summary.memberCount,
    attendance: withRate(summary.attendance),
    hours: { ...hours, homeShare: percent(homeMinutes, totalMinutes) },
    pending: summary.pending,
    payrollTotal: summary.payrollTotal,
    costTrend: await costTrend([{ id: team.id, leaderId: team.leaderId }], monthKey),
    members: summary.members,
  };
}

export async function organizationDashboard(admin: AuthUser, monthKey = currentMonthKey()) {
  const teams = await prisma.team.findMany({
    where: { organizationId: organizationIdOf(admin) },
    select: { id: true, name: true, leaderId: true, leader: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  });
  const perTeam = await Promise.all(teams.map(async (team) => ({ team, summary: await teamSummary(team, monthKey) })));
  const summaries = perTeam.map((p) => p.summary);
  const homeMinutes = summaries.reduce((sum, s) => sum + s.hours.homeMinutes, 0);
  const totalMinutes = summaries.reduce((sum, s) => sum + s.hours.totalMinutes, 0);
  const total = (pick: (s: (typeof summaries)[number]) => number) =>
    round(summaries.reduce((sum, s) => sum + pick(s), 0));

  return {
    month: monthKey,
    memberCount: summaries.reduce((sum, s) => sum + s.memberCount, 0),
    attendance: withRate(addUp(summaries.map((s) => s.attendance))),
    hours: {
      total: total((s) => s.hours.total),
      overtime: total((s) => s.hours.overtime),
      restDay: total((s) => s.hours.restDay),
      homeShare: percent(homeMinutes, totalMinutes),
    },
    pending: {
      corrections: total((s) => s.pending.corrections),
      sickNotes: total((s) => s.pending.sickNotes),
      leaveRequests: total((s) => s.pending.leaveRequests),
    },
    payrollTotal: total((s) => s.payrollTotal),
    costTrend: await costTrend(
      teams.map((t) => ({ id: t.id, leaderId: t.leaderId })),
      monthKey,
    ),
    teams: perTeam.map(({ team: t, summary: s }) => ({
      team: { id: t.id, name: t.name },
      leader: t.leader,
      memberCount: s.memberCount,
      attendanceRate: withRate(s.attendance).rate,
      missingDays: s.attendance.missingDays,
      overtimeHours: s.hours.overtime,
      payrollTotal: s.payrollTotal,
      pending: s.pending.corrections + s.pending.sickNotes + s.pending.leaveRequests,
    })),
  };
}
