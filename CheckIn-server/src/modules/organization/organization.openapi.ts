// תוספת של Claude
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { idParamSchema, z } from '../../common/zod';
import {
  createdInvitationSchema,
  createInvitationSchema,
  invitationSchema,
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
}
