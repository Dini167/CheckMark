import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { z } from '../../common/zod';
import {
  acceptInvitationSchema,
  authResponseSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  okSchema,
  resetPasswordSchema,
  twoFactorCodeSchema,
  twoFactorDisableSchema,
  twoFactorSetupSchema,
  invitationPreviewSchema,
  loginSchema,
  publicUserSchema,
  registerSchema,
  ssoConfigSchema,
  ssoIdentitiesSchema,
  ssoLoginSchema,
  ssoProviderParamSchema,
  ssoTokenSchema,
} from './auth.schemas';

export function registerAuthDocs(registry: OpenAPIRegistry) {
  const tag = 'Auth — התחברות';

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/register',
    tag,
    summary: 'הרשמה',
    description:
      'ארגון חדש: `role: "ORG_ADMIN"` + `organizationName` → נוצר ארגון, והנרשם הוא מנהל הארגון.\n\n' +
      'עובד: `role: "EMPLOYEE"` + `joinCode` → מצטרף לצוות. לעובד אין שדה שכר.\n\n' +
      'ראשי צוותים מצטרפים רק בהזמנה ממנהל הארגון (`/api/auth/invitations/accept`).',
    access: 'public',
    body: registerSchema,
    success: { status: 201, description: 'נרשם בהצלחה — מוחזר טוקן', schema: authResponseSchema },
    errors: [404, 409],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/login',
    tag,
    summary: 'התחברות וקבלת JWT',
    description: 'מחזיר `token` — יש להדביק אותו בכפתור **Authorize**.',
    access: 'public',
    body: loginSchema,
    success: { status: 200, description: 'התחברות הצליחה', schema: authResponseSchema },
    errors: [401],
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/auth/me',
    tag,
    summary: 'פרטי המשתמש המחובר',
    access: 'user',
    success: { status: 200, description: 'פרטי המשתמש והצוות', schema: publicUserSchema },
  });

  // תוספת של Claude
  documentEndpoint(registry, {
    method: 'get',
    path: '/api/auth/invitations/{token}',
    tag,
    summary: 'פרטי הזמנה לפני ההצטרפות',
    access: 'public',
    params: z.object({ token: z.string() }),
    success: { status: 200, description: 'פרטי ההזמנה', schema: invitationPreviewSchema },
    errors: [404, 409, 410],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/invitations/accept',
    tag,
    summary: 'קבלת הזמנה ויצירת משתמש',
    description: 'ראש צוות מקבל צוות חדש בארגון, עם קוד הצטרפות לעובדים.',
    access: 'public',
    body: acceptInvitationSchema,
    success: { status: 201, description: 'המשתמש נוצר — מוחזר טוקן', schema: authResponseSchema },
    errors: [404, 409, 410],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/forgot-password',
    tag,
    summary: 'שכחתי סיסמה — שליחת קישור לאיפוס',
    description: 'התשובה זהה תמיד, כדי שלא אפשר יהיה לגלות אילו כתובות רשומות. הקישור בתוקף שעה.',
    access: 'public',
    body: forgotPasswordSchema,
    success: { status: 200, description: 'אם האימייל רשום — נשלח קישור', schema: okSchema },
    errors: [429],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/reset-password',
    tag,
    summary: 'בחירת סיסמה חדשה מהקישור',
    description: 'כל ההתחברויות הקודמות נפסלות.',
    access: 'public',
    body: resetPasswordSchema,
    success: { status: 200, description: 'הסיסמה הוחלפה', schema: okSchema },
    errors: [404, 410, 429],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/change-password',
    tag,
    summary: 'החלפת סיסמה',
    description: 'מוחזר טוקן חדש. כל ההתחברויות הקודמות נפסלות.',
    access: 'user',
    body: changePasswordSchema,
    success: { status: 200, description: 'הסיסמה הוחלפה', schema: authResponseSchema },
    errors: [429],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/2fa/setup',
    tag,
    summary: 'התחלת הגדרת אימות דו־שלבי (ראש צוות ומנהל ארגון)',
    description: 'מחזיר קוד QR לסריקה באפליקציית אימות. האימות מופעל רק אחרי קוד נכון ב־/2fa/enable.',
    access: 'user',
    success: { status: 200, description: 'פרטי ההגדרה', schema: twoFactorSetupSchema },
    errors: [403],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/2fa/enable',
    tag,
    summary: 'הפעלת אימות דו־שלבי עם קוד מהאפליקציה',
    access: 'user',
    body: twoFactorCodeSchema,
    success: { status: 200, description: 'הופעל', schema: publicUserSchema },
    errors: [403],
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/2fa/disable',
    tag,
    summary: 'כיבוי אימות דו־שלבי (דורש סיסמה)',
    access: 'user',
    body: twoFactorDisableSchema,
    success: { status: 200, description: 'כובה', schema: publicUserSchema },
    errors: [403, 429],
  });

  // תוספת של Claude: כניסה עם Google / Microsoft
  documentEndpoint(registry, {
    method: 'get',
    path: '/api/auth/sso/config',
    tag,
    summary: 'אילו ספקי כניסה הוגדרו',
    access: 'public',
    success: { status: 200, description: 'מזהי הלקוח', schema: ssoConfigSchema },
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/sso/login',
    tag,
    summary: 'כניסה עם Google או Microsoft',
    description: 'עובד רק לחשבון שהמשתמש חיבר בעצמו בעמוד החשבון. מנהל עם אימות דו־שלבי שולח גם את הקוד.',
    access: 'public',
    body: ssoLoginSchema,
    success: { status: 200, description: 'מחובר', schema: authResponseSchema },
    errors: [401, 429],
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/auth/sso/identities',
    tag,
    summary: 'החשבונות החיצוניים שמחוברים אליי',
    access: 'user',
    success: { status: 200, description: 'רשימה', schema: ssoIdentitiesSchema },
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/auth/sso/identities',
    tag,
    summary: 'חיבור חשבון Google או Microsoft',
    access: 'user',
    body: ssoTokenSchema,
    success: { status: 200, description: 'חובר', schema: ssoIdentitiesSchema },
    errors: [401, 409],
  });

  documentEndpoint(registry, {
    method: 'delete',
    path: '/api/auth/sso/identities/{provider}',
    tag,
    summary: 'ניתוק חשבון חיצוני',
    access: 'user',
    params: ssoProviderParamSchema,
    success: { status: 200, description: 'נותק', schema: ssoIdentitiesSchema },
    errors: [404],
  });
}
