import { z } from '../../common/zod';

const name = z.string().trim().min(2, 'שם חייב להכיל לפחות 2 תווים').max(30, 'שם יכול להכיל עד 30 תווים').openapi({ example: 'נועה כהן' });
const email = z
  .email('כתובת אימייל לא תקינה')
  .trim()
  .toLowerCase()
  .max(120)
  .openapi({ example: 'noa@example.com' });
const password = z
  .string()
  .min(8, 'סיסמה חייבת להכיל לפחות 8 תווים')
  .max(72)
  .regex(/[A-Za-z]/, 'סיסמה חייבת להכיל לפחות אות אחת באנגלית')
  .regex(/\d/, 'סיסמה חייבת להכיל לפחות ספרה אחת')
  .openapi({ example: 'Password123' });

// תוספת של Claude: פתיחת ארגון חדש. ראשי צוותים מצטרפים רק בהזמנה ממנהל הארגון.
export const workWeekSchema = z
  .enum(['PRIVATE_5', 'PUBLIC_5'])
  .openapi({ description: 'PRIVATE_5 = מגזר פרטי, 5 ימים (8.6 שעות, יום מקוצר 7.6) · PUBLIC_5 = מגזר ציבורי, 5 ימים (8 שעות)' });

export const organizationNameSchema = z.string().trim().min(2, 'שם הארגון חייב להכיל לפחות 2 תווים').max(80).openapi({ example: 'סטודיו נוכחות בע"מ' });

export const registerOrganizationSchema = z
  .object({
    role: z.literal('ORG_ADMIN'),
    organizationName: organizationNameSchema,
    name,
    email,
    password,
    workWeek: workWeekSchema.optional(),
  })
  .openapi('RegisterOrganization', { description: 'פתיחת ארגון חדש — הנרשם הופך למנהל הארגון' });

export const registerEmployeeSchema = z
  .object({
    role: z.literal('EMPLOYEE'),
    name,
    email,
    password,
    joinCode: z.string().trim().toUpperCase().min(4).max(20).openapi({ example: 'TEAM-DEMO1' }),
  })
  .openapi('RegisterEmployee', {
    description: 'לעובד אין שדה שכר — כל salary שיישלח יתעלם.',
  });

export const registerSchema = z.discriminatedUnion('role', [registerOrganizationSchema, registerEmployeeSchema]);

// תוספת של Claude: קבלת הזמנה לארגון
export const invitationTokenSchema = z.string().trim().min(20).max(100);

export const acceptInvitationSchema = z
  .object({ token: invitationTokenSchema, name, password })
  .openapi('AcceptInvitation', { description: 'האימייל נלקח מההזמנה, ולא מהבקשה' });

export const invitationPreviewSchema = z
  .object({
    organizationName: z.string(),
    email: z.string(),
    role: z.enum(['TEAM_LEADER', 'ORG_ADMIN']),
    teamName: z.string().nullable(),
    expiresAt: z.string(),
  })
  .openapi('InvitationPreview');

// תוספת של Claude: קוד בן 6 ספרות מאפליקציית אימות (Google Authenticator וכו')
const twoFactorCode = z.string().trim().regex(/^\d{6}$/, 'הקוד מכיל 6 ספרות').openapi({ example: '123456' });

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'יש להזין סיסמה').openapi({ example: 'Password123' }),
    code: twoFactorCode.optional().openapi({ description: 'נדרש רק למי שהפעיל אימות דו־שלבי' }),
  })
  .openapi('LoginRequest');

export const teamInfoSchema = z
  .object({
    id: z.number().int().openapi({ example: 1 }),
    name: z.string().openapi({ example: 'צוות פיתוח' }),
    joinCode: z.string().optional().openapi({ example: 'TEAM-DEMO1', description: 'מוחזר רק לראש הצוות' }),
  })
  .openapi('TeamInfo');

export const publicUserSchema = z
  .object({
    id: z.number().int().openapi({ example: 2 }),
    name: z.string().openapi({ example: 'יוסי לוי' }),
    email: z.string().openapi({ example: 'yossi@example.com' }),
    role: z.enum(['EMPLOYEE', 'TEAM_LEADER', 'ORG_ADMIN']),
    salary: z.number().nullable().openapi({ example: 55, description: 'שכר שעתי. null = טרם נקבע ע"י ראש הצוות' }),
    team: teamInfoSchema.nullable(),
    organization: z.object({ id: z.number().int(), name: z.string() }).nullable(), // תוספת של Claude
    twoFactorEnabled: z.boolean(), // תוספת של Claude
  })
  .openapi('User');

export const authResponseSchema = z
  .object({
    token: z.string().openapi({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' }),
    user: publicUserSchema,
  })
  .openapi('AuthResponse');

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;

// תוספת של Claude: סיסמה ואימות דו־שלבי
export const forgotPasswordSchema = z.object({ email }).openapi('ForgotPassword');
export const resetPasswordSchema = z.object({ token: invitationTokenSchema, password }).openapi('ResetPassword');
export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, 'יש להזין את הסיסמה הנוכחית'), newPassword: password })
  .openapi('ChangePassword');
export const twoFactorCodeSchema = z.object({ code: twoFactorCode }).openapi('TwoFactorCode');
export const twoFactorDisableSchema = z.object({ password: z.string().min(1, 'יש להזין סיסמה') }).openapi('TwoFactorDisable');
export const twoFactorSetupSchema = z
  .object({
    secret: z.string().openapi({ description: 'להקלדה ידנית באפליקציה, אם אי אפשר לסרוק' }),
    otpauthUrl: z.string().openapi({ description: 'להצגה כקוד QR' }),
  })
  .openapi('TwoFactorSetup');
export const okSchema = z.object({ ok: z.literal(true) }).openapi('Ok');

// תוספת של Claude: כניסה עם Google / Microsoft
export const ssoProviderSchema = z.enum(['GOOGLE', 'MICROSOFT']);

export const ssoTokenSchema = z
  .object({
    provider: ssoProviderSchema,
    idToken: z.string().min(20).max(5000).openapi({ description: 'אסימון הזהות (ID token) שהדפדפן קיבל מהספק' }),
  })
  .openapi('SsoToken');

export const ssoLoginSchema = ssoTokenSchema
  .extend({ code: twoFactorCode.optional().openapi({ description: 'נדרש רק למי שהפעיל אימות דו־שלבי' }) })
  .openapi('SsoLoginRequest');

export const ssoProviderParamSchema = z.object({ provider: ssoProviderSchema });

export const ssoConfigSchema = z
  .object({
    google: z.string().nullable().openapi({ description: 'Client ID של Google, או null אם לא הוגדר' }),
    microsoft: z.string().nullable().openapi({ description: 'Client ID של Microsoft, או null אם לא הוגדר' }),
  })
  .openapi('SsoConfig');

export const ssoIdentitiesSchema = z
  .array(z.object({ provider: ssoProviderSchema, email: z.string().nullable(), createdAt: z.string() }))
  .openapi('SsoIdentities');
