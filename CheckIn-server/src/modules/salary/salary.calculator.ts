import type { AttendanceSession } from '@prisma/client';
import { rules } from '../../config/rules';
import { minutesByDay } from '../../common/worktime';
import { classifyMinutes, DEFAULT_PAY_POLICY, PAY_RATES, type PayPolicy } from './pay-policy';

const round2 = (n: number) => Math.round(n * 100) / 100;
const hours = (minutes: number) => round2(minutes / 60);

export interface PaySummary {
  salary: number | null;
  salaryMissing: boolean;
  workedDays: number;
  regularHours: number;
  /** All overtime hours (125% + 150%). */
  overtimeHours: number;
  // תוספת של Claude: פירוט לפי החוק
  overtime125Hours: number;
  overtime150Hours: number;
  restDayHours: number;
  basePay: number | null;
  /** Pay for all overtime hours (125% + 150%). */
  overtimePay: number | null;
  restDayPay: number | null;
  bonus: number | null;
  total: number | null;
}

/**
 * Monthly pay from attendance sessions, by Israeli law (see pay-policy.ts):
 *  regular hours × rate + first two daily overtime hours × 125% + further overtime × 150%
 *  + rest-day and holiday hours × 150% (+ leader bonus).
 * When the hourly rate was not set yet, hours are still counted but money is null.
 */
export function calculatePay(
  sessions: AttendanceSession[],
  hourlyRate: number | null,
  bonus = 0,
  policy: PayPolicy = DEFAULT_PAY_POLICY,
  holidays: ReadonlySet<string> = new Set(),
): PaySummary {
  const minutes = classifyMinutes(minutesByDay(sessions), policy, holidays);
  const hoursSummary = {
    workedDays: minutes.workedDays,
    regularHours: hours(minutes.regular),
    overtimeHours: hours(minutes.overtimeFirstTwoHours + minutes.overtimeAfterTwoHours),
    overtime125Hours: hours(minutes.overtimeFirstTwoHours),
    overtime150Hours: hours(minutes.overtimeAfterTwoHours),
    restDayHours: hours(minutes.restDay),
  };

  if (hourlyRate === null) {
    return {
      salary: null,
      salaryMissing: true,
      ...hoursSummary,
      basePay: null,
      overtimePay: null,
      restDayPay: null,
      bonus: null,
      total: null,
    };
  }

  const pay = (mins: number, rate: number) => (mins / 60) * hourlyRate * rate;
  const basePay = round2(pay(minutes.regular, PAY_RATES.regular));
  const overtimePay = round2(
    pay(minutes.overtimeFirstTwoHours, PAY_RATES.overtimeFirstTwoHours) +
      pay(minutes.overtimeAfterTwoHours, PAY_RATES.overtimeAfterTwoHours),
  );
  const restDayPay = round2(pay(minutes.restDay, PAY_RATES.restDay));
  const roundedBonus = round2(bonus);
  return {
    salary: hourlyRate,
    salaryMissing: false,
    ...hoursSummary,
    basePay,
    overtimePay,
    restDayPay,
    bonus: roundedBonus,
    total: round2(basePay + overtimePay + restDayPay + roundedBonus),
  };
}

export function leaderBonus(employeeTotals: (number | null)[]): number {
  const sum = employeeTotals.reduce<number>((acc, t) => acc + (t ?? 0), 0);
  return round2(sum * rules.teamLeaderBonusRate);
}
