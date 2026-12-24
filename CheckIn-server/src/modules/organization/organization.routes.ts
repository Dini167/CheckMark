// תוספת של Claude
import { Router } from 'express';
import { requireAuth, requireRole } from '../../common/auth';
import * as controller from './organization.controller';

export const organizationRouter = Router();

organizationRouter.use(requireAuth, requireRole('ORG_ADMIN'));
organizationRouter.get('/', controller.get);
organizationRouter.patch('/', controller.update);
organizationRouter.get('/invitations', controller.listInvitations);
organizationRouter.post('/invitations', controller.createInvitation);
organizationRouter.delete('/invitations/:id', controller.revokeInvitation);
organizationRouter.get('/payroll', controller.payroll);
organizationRouter.post('/payroll/lock', controller.lockPayroll);
organizationRouter.get('/payroll/export', controller.exportPayroll);
organizationRouter.get('/audit', controller.auditLog);
