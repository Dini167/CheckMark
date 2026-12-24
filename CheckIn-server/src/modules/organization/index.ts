// תוספת של Claude
import type { AppModule } from '../../common/module';
import { registerOrganizationDocs } from './organization.openapi';
import { organizationRouter } from './organization.routes';

export const organizationModule: AppModule = {
  name: 'organization',
  basePath: '/organization',
  router: organizationRouter,
  registerDocs: registerOrganizationDocs,
};
