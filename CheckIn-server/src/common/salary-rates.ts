import { addMonths, currentMonthKey, parseMonthKey, toMonthKey } from './dates';
import { prisma } from './prisma';

/**
 * Hourly rates over time.
 * User.hourlyRate is the starting rate. A SalaryChange row overrides it from the first day
 * of its month onward, so a leader's update can take effect only from next month.
 */

interface RateUser {
  id: number;
  hourlyRate: { toNumber(): number } | null;
}

export interface PendingRate {
  salary: number;
  from: string; // "YYYY-MM"
}

async function changesOf(userIds: number[]) {
  if (userIds.length === 0) return [];
  const changes = await prisma.salaryChange.findMany({
    where: { userId: { in: userIds } },
    orderBy: [{ year: 'asc' }, { month: 'asc' }],
  });
  return changes.map((c) => ({ userId: c.userId, monthKey: toMonthKey(c.year, c.month), rate: c.hourlyRate.toNumber() }));
}

/** The rate in effect during the given month, per user (null = no rate yet). */
export async function ratesForMonth(users: RateUser[], monthKey: string): Promise<Map<number, number | null>> {
  const changes = await changesOf(users.map((u) => u.id));
  return new Map(
    users.map((u) => {
      const applied = changes.filter((c) => c.userId === u.id && c.monthKey <= monthKey).at(-1);
      return [u.id, applied ? applied.rate : u.hourlyRate === null ? null : u.hourlyRate.toNumber()];
    }),
  );
}

export async function rateForMonth(user: RateUser, monthKey = currentMonthKey()): Promise<number | null> {
  return (await ratesForMonth([user], monthKey)).get(user.id)!;
}

/** Rate changes that were set but have not taken effect yet (the latest one per user). */
export async function pendingRates(userIds: number[]): Promise<Map<number, PendingRate>> {
  const current = currentMonthKey();
  const changes = await changesOf(userIds);
  const pending = new Map<number, PendingRate>();
  for (const c of changes) {
    if (c.monthKey > current) pending.set(c.userId, { salary: c.rate, from: c.monthKey });
  }
  return pending;
}

/**
 * Sets a user's hourly rate.
 * - No rate yet (new employee) → applies immediately, so the current month can be paid.
 * - Otherwise → takes effect from next month. Setting it back to the current rate cancels the change.
 */
export async function scheduleRate(user: RateUser, salary: number) {
  const current = await rateForMonth(user);
  if (current === null) {
    await prisma.user.update({ where: { id: user.id }, data: { hourlyRate: salary } });
    return;
  }

  const { year, month } = parseMonthKey(addMonths(currentMonthKey(), 1));
  const key = { userId_year_month: { userId: user.id, year, month } };
  if (salary === current) {
    await prisma.salaryChange.deleteMany({ where: { userId: user.id, year, month } });
    return;
  }
  await prisma.salaryChange.upsert({
    where: key,
    create: { userId: user.id, year, month, hourlyRate: salary },
    update: { hourlyRate: salary },
  });
}
