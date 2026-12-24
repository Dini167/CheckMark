// תוספת של Claude
import { Router } from 'express';
import { requireAuth, requireRole } from '../../common/auth';
import * as controller from './leave.controller';

export const leaveRouter = Router();

leaveRouter.use(requireAuth);
leaveRouter.get('/mine', requireRole('EMPLOYEE', 'TEAM_LEADER'), controller.mine);
leaveRouter.post('/', requireRole('EMPLOYEE', 'TEAM_LEADER'), controller.create);
leaveRouter.delete('/:id', requireRole('EMPLOYEE', 'TEAM_LEADER'), controller.cancel);
leaveRouter.get('/team', requireRole('TEAM_LEADER'), controller.team);
leaveRouter.patch('/:id/review', requireRole('TEAM_LEADER'), controller.review);
leaveRouter.patch('/entitlement/:id', requireRole('TEAM_LEADER'), controller.setEntitlement);
