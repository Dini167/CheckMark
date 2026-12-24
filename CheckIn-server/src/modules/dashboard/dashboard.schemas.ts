// תוספת של Claude: לוח המנהלים — תמונת מצב חודשית של הצוות ושל הארגון
import { monthKeySchema, userSummarySchema, z } from '../../common/zod';

export const dashboardQuerySchema = z.object({
  month: monthKeySchema.optional().openapi({ description: 'ברירת מחדל: החודש הנוכחי' }),
});

const attendanceSchema = z
  .object({
    presentDays: z.number().int().openapi({ description: 'ימי עבודה שבהם העובד דיווח' }),
    missingDays: z.number().int().openapi({ description: 'ימי עבודה בלי דיווח ובלי אישור היעדרות' }),
    missingExitDays: z.number().int().openapi({ description: 'ימים ששכחו בהם לדווח יציאה' }),
    excusedDays: z.number().int().openapi({ description: 'ימי מחלה וחופשה מאושרים' }),
    rate: z
      .number()
      .nullable()
      .openapi({ example: 96.5, description: 'אחוז נוכחות: ימי דיווח מתוך ימי העבודה שעברו (בלי היעדרות מאושרת)' }),
  })
  .openapi('AttendanceStats');

const hoursSchema = z
  .object({
    total: z.number(),
    overtime: z.number(),
    restDay: z.number(),
    homeShare: z.number().nullable().openapi({ example: 35, description: 'אחוז השעות מהבית' }),
  })
  .openapi('HoursStats');

const pendingSchema = z
  .object({ corrections: z.number().int(), sickNotes: z.number().int(), leaveRequests: z.number().int() })
  .openapi('PendingRequests');

const trendSchema = z
  .array(z.object({ month: z.string(), total: z.number(), overtimePay: z.number() }))
  .openapi({ description: 'עלות השכר בשישה החודשים האחרונים, מהישן לחדש' });

export const teamDashboardSchema = z
  .object({
    month: z.string(),
    team: z.object({ id: z.number().int(), name: z.string() }),
    memberCount: z.number().int(),
    attendance: attendanceSchema,
    hours: hoursSchema,
    pending: pendingSchema,
    payrollTotal: z.number(),
    costTrend: trendSchema,
    members: z.array(
      z.object({
        user: userSummarySchema,
        presentDays: z.number().int(),
        missingDays: z.number().int(),
        hours: z.number(),
        overtimeHours: z.number(),
      }),
    ),
  })
  .openapi('TeamDashboard');

export const organizationDashboardSchema = z
  .object({
    month: z.string(),
    memberCount: z.number().int(),
    attendance: attendanceSchema,
    hours: hoursSchema,
    pending: pendingSchema,
    payrollTotal: z.number(),
    costTrend: trendSchema,
    teams: z.array(
      z.object({
        team: z.object({ id: z.number().int(), name: z.string() }),
        leader: userSummarySchema,
        memberCount: z.number().int(),
        attendanceRate: z.number().nullable(),
        missingDays: z.number().int(),
        overtimeHours: z.number(),
        payrollTotal: z.number(),
        pending: z.number().int(),
      }),
    ),
  })
  .openapi('OrganizationDashboard');
