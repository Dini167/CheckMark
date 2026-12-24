import { Router } from 'express';
import { requireAuth, requireRole } from '../../common/auth';
import { accountLimiter, loginLimiter } from '../../common/rate-limit';
import * as controller from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', accountLimiter, controller.register);
authRouter.post('/login', loginLimiter, controller.login);
authRouter.get('/me', requireAuth, controller.me);
// תוספת של Claude
authRouter.get('/invitations/:token', controller.previewInvitation);
authRouter.post('/invitations/accept', accountLimiter, controller.acceptInvitation);
authRouter.post('/forgot-password', accountLimiter, controller.forgotPassword);
authRouter.post('/reset-password', accountLimiter, controller.resetPassword);
authRouter.post('/change-password', requireAuth, loginLimiter, controller.changePassword);
// אימות דו־שלבי: למנהלים, שיש להם גישה לנתוני שכר של אחרים
const managers = requireRole('TEAM_LEADER', 'ORG_ADMIN');
authRouter.post('/2fa/setup', requireAuth, managers, controller.setupTwoFactor);
authRouter.post('/2fa/enable', requireAuth, managers, controller.enableTwoFactor);
authRouter.post('/2fa/disable', requireAuth, managers, loginLimiter, controller.disableTwoFactor);
// כניסה עם Google / Microsoft — רק לחשבון שהמשתמש חיבר בעצמו
authRouter.get('/sso/config', controller.ssoConfig);
authRouter.post('/sso/login', loginLimiter, controller.ssoLogin);
authRouter.get('/sso/identities', requireAuth, controller.ssoIdentities);
authRouter.post('/sso/identities', requireAuth, accountLimiter, controller.ssoLink);
authRouter.delete('/sso/identities/:provider', requireAuth, controller.ssoUnlink);
