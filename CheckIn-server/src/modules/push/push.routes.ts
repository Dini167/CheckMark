// תוספת של Claude
import { Router } from 'express';
import { requireAuth } from '../../common/auth';
import * as controller from './push.controller';

export const pushRouter = Router();

pushRouter.get('/public-key', controller.publicKey);
pushRouter.post('/subscriptions', requireAuth, controller.subscribe);
pushRouter.delete('/subscriptions', requireAuth, controller.unsubscribe);
