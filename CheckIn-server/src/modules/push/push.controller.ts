// תוספת של Claude
import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse } from '../../common/validate';
import { subscriptionSchema, unsubscribeSchema } from './push.schemas';
import * as service from './push.service';

export function publicKey(_req: Request, res: Response) {
  res.json(service.publicKey());
}

export async function subscribe(req: Request, res: Response) {
  await service.subscribe(currentUser(req), parse(subscriptionSchema, req.body));
  res.status(204).end();
}

export async function unsubscribe(req: Request, res: Response) {
  const { endpoint } = parse(unsubscribeSchema, req.body);
  await service.unsubscribe(currentUser(req), endpoint);
  res.status(204).end();
}
