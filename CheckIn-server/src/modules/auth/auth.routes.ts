import { Router } from 'express';
import { requireAuth } from '../../common/auth';
import * as controller from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', controller.register);
authRouter.post('/login', controller.login);
authRouter.get('/me', requireAuth, controller.me);
// תוספת של Claude
authRouter.get('/invitations/:token', controller.previewInvitation);
authRouter.post('/invitations/accept', controller.acceptInvitation);
