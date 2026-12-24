// תוספת של Claude
import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse, parseId } from '../../common/validate';
import { sendDownload } from '../../common/download';
import { exportQuerySchema, lockMonthSchema } from '../salary/salary.schemas';
import { createInvitationSchema, updateOrganizationSchema } from './organization.schemas';
import { auditQuerySchema, monthKeySchema, z } from '../../common/zod';
import { listAudit } from '../../common/audit';
import { organizationIdOf } from './organization.service';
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

const monthQuery = z.object({ month: monthKeySchema });

export async function payroll(req: Request, res: Response) {
  const { month } = parse(monthQuery, req.query);
  res.json(await service.payrollSummary(currentUser(req), month));
}

export async function lockPayroll(req: Request, res: Response) {
  const { month } = parse(lockMonthSchema, req.body);
  res.status(201).json(await service.lockAllTeams(currentUser(req), month));
}

export async function exportPayroll(req: Request, res: Response) {
  const { month, format } = parse(exportQuerySchema, req.query);
  const file = await service.exportPayroll(currentUser(req), month, format);
  sendDownload(res, file.body, file.filename, file.contentType);
}

export async function auditLog(req: Request, res: Response) {
  const { before, limit } = parse(auditQuerySchema, req.query);
  res.json(await listAudit({ organizationId: organizationIdOf(currentUser(req)) }, before, limit));
}
