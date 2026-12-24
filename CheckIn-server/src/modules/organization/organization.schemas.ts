// תוספת של Claude: מודול הארגון — מנהל הארגון רואה את הצוותים, קובע את הגדרות השכר ומזמין מנהלים.
import { userSummarySchema, z } from '../../common/zod';
import { organizationNameSchema, workWeekSchema } from '../auth/auth.schemas';

const shortDaySchema = z
  .number()
  .int()
  .min(0)
  .max(4)
  .openapi({ example: 4, description: 'היום המקוצר במגזר הפרטי: 0 = ראשון ... 4 = חמישי' });

const vacationDaysSchema = z
  .number()
  .int()
  .min(0)
  .max(60)
  .openapi({ example: 12, description: 'ימי חופשה בשנה לעובד (ברירת מחדל; ראש הצוות יכול לשנות לעובד מסוים)' });

export const organizationSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    workWeek: workWeekSchema,
    shortDay: shortDaySchema,
    vacationDaysPerYear: vacationDaysSchema,
    teams: z.array(
      z.object({
        id: z.number().int(),
        name: z.string(),
        joinCode: z.string(),
        leader: userSummarySchema,
        memberCount: z.number().int().openapi({ description: 'כולל ראש הצוות' }),
      }),
    ),
    admins: z.array(userSummarySchema),
  })
  .openapi('Organization');

export const updateOrganizationSchema = z
  .object({ name: organizationNameSchema.optional(), workWeek: workWeekSchema.optional(), shortDay: shortDaySchema.optional(),
    vacationDaysPerYear: vacationDaysSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'יש לשלוח לפחות שדה אחד לעדכון')
  .openapi('UpdateOrganization');

export const createInvitationSchema = z
  .object({
    email: z.email('כתובת אימייל לא תקינה').trim().toLowerCase().max(120),
    role: z.enum(['TEAM_LEADER', 'ORG_ADMIN']),
    teamName: z.string().trim().min(2).max(80).optional().openapi({ description: 'חובה לראש צוות: שם הצוות שייפתח' }),
    hourlyRate: z.number().min(0).max(1000).optional().openapi({ description: 'שכר שעתי של ראש הצוות' }),
  })
  .refine((v) => v.role !== 'TEAM_LEADER' || v.teamName, { message: 'לראש צוות יש לכתוב שם צוות', path: ['teamName'] })
  .openapi('CreateInvitation');

export const invitationSchema = z
  .object({
    id: z.number().int(),
    email: z.string(),
    role: z.enum(['TEAM_LEADER', 'ORG_ADMIN']),
    teamName: z.string().nullable(),
    hourlyRate: z.number().nullable(),
    status: z.enum(['PENDING', 'ACCEPTED', 'EXPIRED']),
    expiresAt: z.string(),
    createdAt: z.string(),
    invitedBy: userSummarySchema,
  })
  .openapi('Invitation');

export const createdInvitationSchema = invitationSchema
  .extend({
    inviteUrl: z.string().openapi({ description: 'הקישור להצטרפות. מוצג פעם אחת בלבד — אפשר להעתיק ולשלוח' }),
    emailSent: z.boolean().openapi({ description: 'false = שירות המיילים לא מוגדר, ויש לשלוח את הקישור ידנית' }),
  })
  .openapi('CreatedInvitation');

export const organizationPayrollSchema = z
  .object({
    month: z.string().openapi({ example: '2026-11' }),
    teams: z.array(
      z.object({
        team: userSummarySchema.openapi({ description: 'id ושם הצוות' }),
        leader: userSummarySchema,
        isLocked: z.boolean(),
        memberCount: z.number().int(),
        membersMissingSalary: z.number().int(),
        teamTotal: z.number(),
      }),
    ),
    organizationTotal: z.number(),
    allLocked: z.boolean(),
  })
  .openapi('OrganizationPayroll');
