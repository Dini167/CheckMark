// תוספת של Claude
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { auditEntrySchema, auditQuerySchema, idParamSchema, monthKeySchema, z } from '../../common/zod';
import { downloadSchema, exportQuerySchema, lockMonthSchema } from '../salary/salary.schemas';
import {
  createdInvitationSchema,
  createInvitationSchema,
  invitationSchema,
  organizationPayrollSchema,
  organizationSchema,
  updateOrganizationSchema,
} from './organization.schemas';

export function registerOrganizationDocs(registry: OpenAPIRegistry) {
  const tag = 'Organization — ניהול ארגון';

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/organization',
    tag,
    summary: 'הארגון שלי: הגדרות, צוותים ומנהלים',
    access: 'admin',
    success: { status: 200, description: 'פרטי הארגון', schema: organizationSchema },
  });

  documentEndpoint(registry, {
    method: 'patch',
    path: '/api/organization',
    tag,
    summary: 'עדכון שם הארגון והגדרות השכר',
    access: 'admin',
    body: updateOrganizationSchema,
    success: { status: 200, description: 'עודכן', schema: organizationSchema },
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/organization/invitations',
    tag,
    summary: 'הזמנות שנשלחו',
    access: 'admin',
    success: { status: 200, description: 'מהחדשה לישנה', schema: z.array(invitationSchema) },
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/organization/invitations',
    tag,
    summary: 'הזמנת ראש צוות או מנהל',
    description: 'נשלח מייל אם שירות המיילים מוגדר. הקישור מוחזר תמיד, כדי שאפשר יהיה לשלוח אותו גם ידנית.',
    access: 'admin',
    body: createInvitationSchema,
    success: { status: 201, description: 'ההזמנה נוצרה', schema: createdInvitationSchema },
    errors: [409],
  });

  documentEndpoint(registry, {
    method: 'delete',
    path: '/api/organization/invitations/{id}',
    tag,
    summary: 'ביטול הזמנה שעוד לא נוצלה',
    access: 'admin',
    params: idParamSchema,
    success: { status: 204, description: 'בוטלה' },
    errors: [404],
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/organization/payroll',
    tag,
    summary: 'סיכום שכר לכל הצוותים בחודש',
    access: 'admin',
    query: z.object({ month: monthKeySchema }),
    success: { status: 200, description: 'סכום לכל צוות ולארגון', schema: organizationPayrollSchema },
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/organization/payroll/lock',
    tag,
    summary: 'נעילת החודש בכל הצוותים שעוד לא ננעלו',
    access: 'admin',
    body: lockMonthSchema,
    success: { status: 201, description: 'ננעל', schema: organizationPayrollSchema },
    errors: [409],
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/organization/payroll/export',
    tag,
    summary: 'קובץ שכר אחד לכל הארגון (אקסל או CSV)',
    description: 'רק אחרי שהחודש ננעל בכל הצוותים.',
    access: 'admin',
    query: exportQuerySchema,
    success: { status: 200, description: 'הקובץ', schema: downloadSchema, contentType: 'application/octet-stream' },
    errors: [409],
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/organization/audit',
    tag,
    summary: 'יומן שינויים — מי שינה מה ומתי',
    description: 'מהחדש לישן, 50 בכל דף. אי אפשר למחוק או לערוך רשומות.',
    access: 'admin',
    query: auditQuerySchema,
    success: { status: 200, description: 'רשומות', schema: z.array(auditEntrySchema) },
  });
}
