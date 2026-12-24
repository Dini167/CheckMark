// תוספת של Claude
import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse, parseId } from '../../common/validate';
import {
  createLeaveSchema,
  entitlementSchema,
  reviewLeaveSchema,
  teamLeaveQuerySchema,
  yearQuerySchema,
} from './leave.schemas';
import * as service from './leave.service';

export async function mine(req: Request, res: Response) {
  const { year } = parse(yearQuerySchema, req.query);
  res.json(await service.listMine(currentUser(req), year));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await service.create(currentUser(req), parse(createLeaveSchema, req.body)));
}

export async function cancel(req: Request, res: Response) {
  await service.cancel(currentUser(req), parseId(req.params.id));
  res.status(204).end();
}

export async function team(req: Request, res: Response) {
  const { status } = parse(teamLeaveQuerySchema, req.query);
  res.json(await service.listTeam(currentUser(req), status));
}

export async function review(req: Request, res: Response) {
  const { decision } = parse(reviewLeaveSchema, req.body);
  res.json(await service.review(currentUser(req), parseId(req.params.id), decision));
}

export async function setEntitlement(req: Request, res: Response) {
  const { days } = parse(entitlementSchema, req.body);
  res.json(await service.setEntitlement(currentUser(req), parseId(req.params.id), days));
}
