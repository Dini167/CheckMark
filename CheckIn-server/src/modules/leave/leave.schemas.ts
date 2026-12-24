// תוספת של Claude: בקשות היעדרות — חופשה, מילואים, חל"ת
import { dateKeySchema, userSummarySchema, z } from '../../common/zod';

export const leaveTypeSchema = z
  .enum(['VACATION', 'RESERVE_DUTY', 'UNPAID'])
  .openapi({
    description: 'VACATION = חופשה שנתית (יורדת מהיתרה) · RESERVE_DUTY = מילואים · UNPAID = חופשה ללא תשלום',
  });

export const createLeaveSchema = z
  .object({
    type: leaveTypeSchema,
    fromDate: dateKeySchema,
    toDate: dateKeySchema,
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.toDate >= v.fromDate, { message: 'תאריך הסיום לפני תאריך ההתחלה', path: ['toDate'] })
  .refine((v) => v.fromDate.slice(0, 4) === v.toDate.slice(0, 4), {
    message: 'בקשה אחת לא יכולה לחצות שנה — אפשר לפצל לשתי בקשות',
    path: ['toDate'],
  })
  .openapi('CreateLeaveRequest');

export const reviewLeaveSchema = z.object({ decision: z.enum(['APPROVED', 'REJECTED']) }).openapi('ReviewLeaveRequest');

export const teamLeaveQuerySchema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional() });

export const yearQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional().openapi({ description: 'ברירת מחדל: השנה הנוכחית' }),
});

export const entitlementSchema = z
  .object({
    days: z
      .number()
      .int()
      .min(0)
      .max(60)
      .nullable()
      .openapi({ description: 'ימי חופשה בשנה. null = ברירת המחדל של הארגון' }),
  })
  .openapi('VacationEntitlement');

export const balanceSchema = z
  .object({
    year: z.number().int(),
    entitlement: z.number().int().openapi({ description: 'ימי חופשה לשנה' }),
    used: z.number().int().openapi({ description: 'ימי חופשה שאושרו' }),
    pending: z.number().int().openapi({ description: 'ימי חופשה שממתינים לאישור' }),
    remaining: z.number().int().openapi({ description: 'ימים שנשארו (בלי הממתינים)' }),
  })
  .openapi('VacationBalance');

export const leaveRequestSchema = z
  .object({
    id: z.number().int(),
    user: userSummarySchema,
    type: leaveTypeSchema,
    fromDate: z.string(),
    toDate: z.string(),
    workDays: z.number().int(),
    note: z.string().nullable(),
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
    reviewedBy: userSummarySchema.nullable(),
    reviewedAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi('LeaveRequest');

export const myLeaveSchema = z
  .object({ balance: balanceSchema, requests: z.array(leaveRequestSchema) })
  .openapi('MyLeave');

export const teamLeaveSchema = z
  .array(leaveRequestSchema.extend({ balance: balanceSchema }))
  .openapi('TeamLeaveRequests');

export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;
