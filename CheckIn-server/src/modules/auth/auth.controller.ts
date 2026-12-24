import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse } from '../../common/validate';
import {
  acceptInvitationSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  invitationTokenSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  twoFactorCodeSchema,
  twoFactorDisableSchema,
} from './auth.schemas';
import * as service from './auth.service';

export async function register(req: Request, res: Response) {
  const input = parse(registerSchema, req.body);
  res.status(201).json(await service.register(input));
}

export async function login(req: Request, res: Response) {
  const input = parse(loginSchema, req.body);
  res.json(await service.login(input));
}

export async function me(req: Request, res: Response) {
  res.json(await service.getMe(currentUser(req).id));
}

// תוספת של Claude: הזמנות לארגון
export async function previewInvitation(req: Request, res: Response) {
  res.json(await service.previewInvitation(parse(invitationTokenSchema, req.params.token)));
}

export async function acceptInvitation(req: Request, res: Response) {
  const input = parse(acceptInvitationSchema, req.body);
  res.status(201).json(await service.acceptInvitation(input));
}

// תוספת של Claude: סיסמה ואימות דו־שלבי
export async function forgotPassword(req: Request, res: Response) {
  res.json(await service.forgotPassword(parse(forgotPasswordSchema, req.body).email));
}

export async function resetPassword(req: Request, res: Response) {
  res.json(await service.resetPassword(parse(resetPasswordSchema, req.body)));
}

export async function changePassword(req: Request, res: Response) {
  res.json(await service.changePassword(currentUser(req), parse(changePasswordSchema, req.body)));
}

export async function setupTwoFactor(req: Request, res: Response) {
  res.json(await service.setupTwoFactor(currentUser(req)));
}

export async function enableTwoFactor(req: Request, res: Response) {
  res.json(await service.enableTwoFactor(currentUser(req), parse(twoFactorCodeSchema, req.body).code));
}

export async function disableTwoFactor(req: Request, res: Response) {
  res.json(await service.disableTwoFactor(currentUser(req), parse(twoFactorDisableSchema, req.body).password));
}
