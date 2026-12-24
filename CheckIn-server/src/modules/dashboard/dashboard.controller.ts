// תוספת של Claude
import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse } from '../../common/validate';
import { dashboardQuerySchema } from './dashboard.schemas';
import * as service from './dashboard.service';

export async function team(req: Request, res: Response) {
  const { month } = parse(dashboardQuerySchema, req.query);
  res.json(await service.teamDashboard(currentUser(req), month));
}

export async function organization(req: Request, res: Response) {
  const { month } = parse(dashboardQuerySchema, req.query);
  res.json(await service.organizationDashboard(currentUser(req), month));
}
