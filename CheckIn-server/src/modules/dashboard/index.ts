// תוספת של Claude
import type { AppModule } from '../../common/module';
import { registerDashboardDocs } from './dashboard.openapi';
import { dashboardRouter } from './dashboard.routes';

export const dashboardModule: AppModule = {
  name: 'dashboard',
  basePath: '/dashboard',
  router: dashboardRouter,
  registerDocs: registerDashboardDocs,
};
