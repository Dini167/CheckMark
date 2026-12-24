// תוספת של Claude
import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse, parseId } from '../../common/validate';
import { createInvitationSchema, updateOrganizationSchema } from './organization.schemas';
import * as service from './organization.service';

export async function get(req: Request, res: Response) {
  res.json(await service.getOrganization(currentUser(req)));
}

export async function update(req: Request, res: Response) {
  res.json(await service.updateOrganization(currentUser(req), parse(updateOrganizationSchema, req.body)));
}

export async function listInvitations(req: Request, res: Response) {
  res.json(await service.listInvitations(currentUser(req)));
}

export async function createInvitation(req: Request, res: Response) {
  res.status(201).json(await service.createInvitation(currentUser(req), parse(createInvitationSchema, req.body)));
}

export async function revokeInvitation(req: Request, res: Response) {
  await service.revokeInvitation(currentUser(req), parseId(req.params.id));
  res.status(204).end();
}
