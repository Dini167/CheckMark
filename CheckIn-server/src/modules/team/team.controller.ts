import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse, parseId } from '../../common/validate';
import { salarySchema, membersQuerySchema } from './team.schemas';
import { listAudit } from '../../common/audit';
import { auditQuerySchema } from '../../common/zod';
import * as service from './team.service';

export async function getMyTeam(req: Request, res: Response) {
  res.json(await service.getMyTeam(currentUser(req)));
}

export async function listMembers(req: Request, res: Response) {
  const query = parse(membersQuerySchema, req.query);
  res.json(await service.listMembers(currentUser(req), query.missingSalary ?? false));
}

export async function updateSalary(req: Request, res: Response) {
  const { salary } = parse(salarySchema, req.body);
  res.json(await service.updateSalary(currentUser(req), parseId(req.params.id), salary));
}

// תוספת של Claude: יומן השינויים של הצוות
export async function auditLog(req: Request, res: Response) {
  const { before, limit } = parse(auditQuerySchema, req.query);
  res.json(await listAudit({ teamId: currentUser(req).teamId ?? -1 }, before, limit));
}
