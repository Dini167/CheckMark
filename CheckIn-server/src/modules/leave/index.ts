// תוספת של Claude
import type { AppModule } from '../../common/module';
import { registerLeaveDocs } from './leave.openapi';
import { leaveRouter } from './leave.routes';

export const leaveModule: AppModule = {
  name: 'leave',
  basePath: '/leave',
  router: leaveRouter,
  registerDocs: registerLeaveDocs,
};
