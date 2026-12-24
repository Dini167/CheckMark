// תוספת של Claude
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { publicKeySchema, subscriptionSchema, unsubscribeSchema } from './push.schemas';

export function registerPushDocs(registry: OpenAPIRegistry) {
  const tag = 'Push — התראות דחיפה';

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/push/public-key',
    tag,
    summary: 'האם ההתראות פעילות, והמפתח הציבורי להרשמה',
    access: 'public',
    success: { status: 200, description: 'מפתח', schema: publicKeySchema },
  });

  documentEndpoint(registry, {
    method: 'post',
    path: '/api/push/subscriptions',
    tag,
    summary: 'רישום הדפדפן לקבלת התראות',
    description: 'עובד יקבל את בדיקות הזמינות גם כשהאתר סגור; ראש צוות יקבל הודעה על כל בקשה חדשה.',
    access: 'user',
    body: subscriptionSchema,
    success: { status: 204, description: 'נרשם' },
  });

  documentEndpoint(registry, {
    method: 'delete',
    path: '/api/push/subscriptions',
    tag,
    summary: 'ביטול ההתראות בדפדפן הזה',
    access: 'user',
    body: unsubscribeSchema,
    success: { status: 204, description: 'בוטל' },
  });
}
