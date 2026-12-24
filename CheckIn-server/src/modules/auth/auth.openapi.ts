import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { z } from '../../common/zod';
import {
  acceptInvitationSchema,
  authResponseSchema,
  invitationPreviewSchema,
  loginSchema,
  publicUserSchema,
  registerSchema,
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
}
