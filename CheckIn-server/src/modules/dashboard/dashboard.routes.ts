// תוספת של Claude
import { Router } from 'express';
import { requireAuth, requireRole } from '../../common/auth';
import * as controller from './dashboard.controller';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);
dashboardRouter.get('/team', requireRole('TEAM_LEADER'), controller.team);
dashboardRouter.get('/organization', requireRole('ORG_ADMIN'), controller.organization);
