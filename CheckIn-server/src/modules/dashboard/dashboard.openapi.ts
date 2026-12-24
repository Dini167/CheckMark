// תוספת של Claude
import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documentEndpoint } from '../../common/openapi';
import { dashboardQuerySchema, organizationDashboardSchema, teamDashboardSchema } from './dashboard.schemas';

export function registerDashboardDocs(registry: OpenAPIRegistry) {
  const tag = 'Dashboard — לוח מנהלים';

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/dashboard/team',
    tag,
    summary: 'תמונת מצב חודשית של הצוות',
    description: 'אחוז נוכחות, ימים חסרים, שעות נוספות, עבודה מהבית, בקשות ממתינות ועלות השכר בשישה חודשים.',
    access: 'leader',
    query: dashboardQuerySchema,
    success: { status: 200, description: 'לוח הצוות', schema: teamDashboardSchema },
  });

  documentEndpoint(registry, {
    method: 'get',
    path: '/api/dashboard/organization',
    tag,
    summary: 'תמונת מצב חודשית של הארגון, עם השוואה בין הצוותים',
    access: 'admin',
    query: dashboardQuerySchema,
    success: { status: 200, description: 'לוח הארגון', schema: organizationDashboardSchema },
  });
}
