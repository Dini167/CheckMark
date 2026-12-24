// תוספת של Claude
import { on } from '../../common/events';
import type { AppModule } from '../../common/module';
import { registerPushDocs } from './push.openapi';
import { pushRouter } from './push.routes';
import { notifyLeader } from './push.service';

export const pushModule: AppModule = {
  name: 'push',
  basePath: '/push',
  router: pushRouter,
  registerDocs: registerPushDocs,
  // The request itself must not wait for the push service, so the notice is sent in the background.
  init: () =>
    on('requestSubmitted', (event) => {
      notifyLeader(event).catch((err) => console.error('Leader notification failed:', err));
    }),
};
