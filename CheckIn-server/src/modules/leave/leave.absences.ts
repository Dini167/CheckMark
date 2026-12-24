// תוספת של Claude: ימי היעדרות בחודש — לדוח השכר ולצילום שנשמר בנעילה.
import { daysBetween, dbToKey, isWorkDay, keyToDb, monthRange } from '../../common/dates';
import { prisma } from '../../common/prisma';

export interface Absences {
  vacationDays: number;
  reserveDutyDays: number;
  unpaidLeaveDays: number;
  sickDays: number;
}

export const NO_ABSENCES: Absences = { vacationDays: 0, reserveDutyDays: 0, unpaidLeaveDays: 0, sickDays: 0 };

const FIELD_BY_LEAVE_TYPE = {
  VACATION: 'vacationDays',
  RESERVE_DUTY: 'reserveDutyDays',
  UNPAID: 'unpaidLeaveDays',
} as const;

/**
 * Approved absences of each user in one month, in work days.
 * A range that crosses the month is cut to the month; weekends and the team's non-working days are not counted.
 */
export async function absencesForMonth(
  teamId: number | null,
  userIds: number[],
  monthKey: string,
): Promise<Map<number, Absences>> {
  const { from, to } = monthRange(monthKey);
  const inMonth = { fromDate: { lte: keyToDb(to) }, toDate: { gte: keyToDb(from) } };
  const [closedDays, leaves, sickNotes] = await Promise.all([
    teamId === null
      ? []
      : prisma.nonWorkingDay.findMany({
          where: { teamId, date: { gte: keyToDb(from), lte: keyToDb(to) } },
          select: { date: true },
        }),
    prisma.leaveRequest.findMany({ where: { userId: { in: userIds }, status: 'APPROVED', ...inMonth } }),
    prisma.sickNote.findMany({ where: { userId: { in: userIds }, status: 'APPROVED', ...inMonth } }),
  ]);

  const closed = new Set(closedDays.map((d) => dbToKey(d.date)));
  const workDaysIn = (fromDate: Date, toDate: Date) => {
    const start = dbToKey(fromDate) > from ? dbToKey(fromDate) : from;
    const end = dbToKey(toDate) < to ? dbToKey(toDate) : to;
    return daysBetween(start, end).filter((key) => isWorkDay(key) && !closed.has(key)).length;
  };

  const result = new Map<number, Absences>(userIds.map((id) => [id, { ...NO_ABSENCES }]));
  for (const leave of leaves) {
    result.get(leave.userId)![FIELD_BY_LEAVE_TYPE[leave.type]] += workDaysIn(leave.fromDate, leave.toDate);
  }
  for (const note of sickNotes) {
    result.get(note.userId)!.sickDays += workDaysIn(note.fromDate, note.toDate);
  }
  return result;
}
