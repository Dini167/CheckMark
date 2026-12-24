import { monthKeySchema, userSummarySchema, z } from '../../common/zod';

export const monthQuerySchema = z.object({
  month: monthKeySchema.optional().openapi({ description: 'ברירת מחדל: החודש הנוכחי' }),
});

export const lockMonthSchema = z.object({ month: monthKeySchema }).openapi('LockMonthRequest');

// תוספת של Claude: ייצוא שכר של חודש נעול
export const exportQuerySchema = z.object({
  month: monthKeySchema,
  format: z.enum(['xlsx', 'csv']).default('xlsx').openapi({ description: 'xlsx = אקסל · csv = לתוכנת שכר' }),
});
export const downloadSchema = z.string().openapi({ type: 'string', format: 'binary' });

const money = (example: number) => z.number().nullable().openapi({ example, description: 'null = השכר השעתי עוד לא נקבע' });

export const paySummarySchema = z
  .object({
    month: z.string().openapi({ example: '2026-10' }),
    salary: z.number().nullable().openapi({ example: 55, description: 'שכר שעתי' }),
    salaryMissing: z.boolean().openapi({ description: 'true = להציג "נתוני השכר עדיין לא זמינים"' }),
    workedDays: z.number().int().openapi({ example: 9 }),
    regularHours: z.number().openapi({ example: 70.5 }),
    overtimeHours: z.number().openapi({ example: 3.25, description: 'כל השעות הנוספות (125% + 150%)' }),
    // תוספת של Claude: פירוט לפי חוק שעות עבודה ומנוחה
    overtime125Hours: z.number().openapi({ example: 2, description: 'השעתיים הנוספות הראשונות בכל יום' }),
    overtime150Hours: z.number().openapi({ example: 1.25, description: 'שעות נוספות מעבר לשעתיים' }),
    restDayHours: z.number().openapi({ example: 0, description: 'שעות בשבת ובחג (150%)' }),
    basePay: money(3877.5),
    overtimePay: money(223.44),
    restDayPay: money(0),
    bonus: money(0).openapi({ description: 'בונוס ראש צוות (5% משכר העובדים). לעובד תמיד 0' }),
    total: money(4100.94),
    // תוספת של Claude: ימי היעדרות מאושרים בחודש (ימי עבודה בלבד)
    absences: z
      .object({
        vacationDays: z.number().int(),
        reserveDutyDays: z.number().int(),
        unpaidLeaveDays: z.number().int(),
        sickDays: z.number().int(),
      })
      .openapi('MonthAbsences'),
    isLocked: z.boolean().openapi({ description: 'true = חודש נעול, הסכום סופי' }),
    isCurrentMonth: z.boolean(),
  })
  .openapi('PaySummary');

export const teamPayrollSchema = z
  .object({
    month: z.string(),
    isLocked: z.boolean(),
    members: z.array(paySummarySchema.extend({ user: userSummarySchema, role: z.enum(['EMPLOYEE', 'TEAM_LEADER']) })),
    employeesTotal: z.number().openapi({ description: 'סה"כ שכר העובדים' }),
    leaderBonus: z.number().openapi({ description: '5% מסה"כ שכר העובדים' }),
    teamTotal: z.number().openapi({ description: 'סה"כ כולל ראש הצוות' }),
    membersMissingSalary: z.number().int(),
  })
  .openapi('TeamPayroll');

export const monthLockSchema = z
  .object({
    month: z.string().openapi({ example: '2026-09' }),
    lockedAt: z.string(),
    lockedBy: userSummarySchema,
  })
  .openapi('MonthLock');
