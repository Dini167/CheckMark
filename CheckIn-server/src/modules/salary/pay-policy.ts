/**
 * תוספת של Claude: חלוקת שעות העבודה לפי חוק שעות עבודה ומנוחה.
 *
 * - יום רגיל: השעות עד גבול היום משולמות ב־100%.
 * - שעות נוספות ביום: השעתיים הראשונות ב־125%, וכל שעה אחריהן ב־150%.
 * - שבוע: שעות רגילות מעבר לגבול השבועי (למשל עבודה ביום שישי) הופכות לשעות נוספות.
 * - יום מנוחה (שבת) או חג: כל השעות ב־150% לפחות.
 *
 * הקובץ "טהור": הוא לא ניגש למסד הנתונים, ולכן קל לבדוק ולהסביר אותו.
 */
import { addDays, dayOfWeek } from '../../common/dates';

export const WORK_WEEKS = ['PRIVATE_5', 'PUBLIC_5'] as const;
export type WorkWeek = (typeof WORK_WEEKS)[number];

/** Organization-level pay settings. */
export interface PayPolicy {
  workWeek: WorkWeek;
  /** The shortened day in a private-sector 5-day week (0 = Sunday ... 4 = Thursday). */
  shortDay: number;
}

export const DEFAULT_PAY_POLICY: PayPolicy = { workWeek: 'PRIVATE_5', shortDay: 4 };

const SATURDAY = 6;
const FIRST_OVERTIME_TIER_MINUTES = 2 * 60;

export const PAY_RATES = {
  regular: 1,
  overtimeFirstTwoHours: 1.25,
  overtimeAfterTwoHours: 1.5,
  restDay: 1.5,
} as const;

const WORK_WEEK_RULES: Record<WorkWeek, { workDays: readonly number[]; fullDayMinutes: number; shortDayMinutes: number | null }> = {
  // מגזר פרטי, 5 ימים: 8.6 שעות ביום ויום אחד מקוצר של 7.6 שעות = 42 שעות בשבוע
  PRIVATE_5: { workDays: [0, 1, 2, 3, 4], fullDayMinutes: 516, shortDayMinutes: 456 },
  // מגזר ציבורי, 5 ימים: 8 שעות ביום
  PUBLIC_5: { workDays: [0, 1, 2, 3, 4], fullDayMinutes: 480, shortDayMinutes: null },
};

/** Regular minutes allowed on a day before overtime starts (0 = not a regular work day). */
export function dayLimitMinutes(dateKey: string, policy: PayPolicy): number {
  const rule = WORK_WEEK_RULES[policy.workWeek];
  const day = dayOfWeek(dateKey);
  if (!rule.workDays.includes(day)) return 0;
  return rule.shortDayMinutes !== null && day === policy.shortDay ? rule.shortDayMinutes : rule.fullDayMinutes;
}

export function weeklyLimitMinutes(policy: PayPolicy): number {
  const rule = WORK_WEEK_RULES[policy.workWeek];
  return rule.workDays.reduce((sum, day) => sum + dayLimitMinutes(dayKeyOfWeekday(day), policy), 0);
}

/** Any date that falls on the given weekday (used only to read the weekday's limit). */
function dayKeyOfWeekday(weekday: number): string {
  return addDays('2026-01-04', weekday); // 2026-01-04 is a Sunday
}

export interface MinutesBreakdown {
  workedDays: number;
  regular: number;
  overtimeFirstTwoHours: number;
  overtimeAfterTwoHours: number;
  restDay: number;
}

/** Splits overtime minutes into the 125% part (first two hours) and the 150% part. */
function splitOvertime(minutes: number) {
  const first = Math.min(minutes, FIRST_OVERTIME_TIER_MINUTES);
  return { first, after: minutes - first };
}

/**
 * Classifies each day's worked minutes into pay tiers.
 * @param minutesByDay worked minutes per date ("YYYY-MM-DD")
 * @param holidays dates that are holidays (paid like the weekly rest day)
 */
export function classifyMinutes(
  minutesByDay: ReadonlyMap<string, number>,
  policy: PayPolicy = DEFAULT_PAY_POLICY,
  holidays: ReadonlySet<string> = new Set(),
): MinutesBreakdown {
  const result: MinutesBreakdown = { workedDays: 0, regular: 0, overtimeFirstTwoHours: 0, overtimeAfterTwoHours: 0, restDay: 0 };
  const regularByWeek = new Map<string, number>();

  for (const [date, minutes] of minutesByDay) {
    if (minutes <= 0) continue;
    result.workedDays++;

    if (dayOfWeek(date) === SATURDAY || holidays.has(date)) {
      result.restDay += minutes;
      continue;
    }

    const limit = dayLimitMinutes(date, policy);
    // ביום שאינו יום עבודה רגיל (למשל שישי) אין גבול יומי: השעות נבדקות מול הגבול השבועי
    const regular = limit === 0 ? minutes : Math.min(minutes, limit);
    const overtime = splitOvertime(minutes - regular);
    result.regular += regular;
    result.overtimeFirstTwoHours += overtime.first;
    result.overtimeAfterTwoHours += overtime.after;

    const week = addDays(date, -dayOfWeek(date));
    regularByWeek.set(week, (regularByWeek.get(week) ?? 0) + regular);
  }

  // שעות רגילות מעבר לגבול השבועי הופכות לשעות נוספות
  const weeklyLimit = weeklyLimitMinutes(policy);
  for (const weekRegular of regularByWeek.values()) {
    const excess = Math.max(0, weekRegular - weeklyLimit);
    const overtime = splitOvertime(excess);
    result.regular -= excess;
    result.overtimeFirstTwoHours += overtime.first;
    result.overtimeAfterTwoHours += overtime.after;
  }

  return result;
}
