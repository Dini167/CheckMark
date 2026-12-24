// תוספת של Claude
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { idParamSchema } from '../../common/zod';
import {
  balanceSchema,
  createLeaveSchema,
  entitlementSchema,
  leaveRequestSchema,
  myLeaveSchema,
  reviewLeaveSchema,
  teamLeaveQuerySchema,
  teamLeaveSchema,
  yearQuerySchema,
} from './leave.schemas';

export function registerLeaveDocs(registry: OpenAPIRegistry) {
  const tag = 'Leave — היעדרויות וחופשות';

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/leave/mine',
    tag,
    summary: 'הבקשות שלי ויתרת החופשה',
    access: 'user',
    query: yearQuerySchema,
    success: { status: 200, description: 'יתרה ובקשות', schema: myLeaveSchema },
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/leave',
    tag,
    summary: 'בקשת היעדרות חדשה',
    description: 'נספרים רק ימי עבודה (בלי סופי שבוע וימים שאינם ימי עבודה בצוות). חופשה שנתית צריכה להיכנס ביתרה.',
    access: 'user',
    body: createLeaveSchema,
    success: { status: 201, description: 'נשלחה לראש הצוות', schema: leaveRequestSchema },
    errors: [409],
  });

  documentEndpoint(registry, {
    method: 'delete',
    path: '/api/leave/{id}',
    tag,
    summary: 'ביטול בקשה שעוד לא טופלה',
    access: 'user',
    params: idParamSchema,
    success: { status: 204, description: 'בוטלה' },
    errors: [404],
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/leave/team',
    tag,
    summary: 'בקשות הצוות, עם יתרת החופשה של כל עובד',
    access: 'leader',
    query: teamLeaveQuerySchema,
    success: { status: 200, description: 'הממתינות קודם', schema: teamLeaveSchema },
  });

  documentEndpoint(registry, {
    method: 'patch',
    path: '/api/leave/{id}/review',
    tag,
    summary: 'אישור או דחייה',
    access: 'leader',
    params: idParamSchema,
    body: reviewLeaveSchema,
    success: { status: 200, description: 'טופלה', schema: leaveRequestSchema },
    errors: [404, 409],
  });

  documentEndpoint(registry, {
    method: 'patch',
    path: '/api/leave/entitlement/{id}',
    tag,
    summary: 'ימי חופשה בשנה לעובד',
    access: 'leader',
    params: idParamSchema,
    body: entitlementSchema,
    success: { status: 200, description: 'היתרה המעודכנת', schema: balanceSchema },
    errors: [404],
  });
}
