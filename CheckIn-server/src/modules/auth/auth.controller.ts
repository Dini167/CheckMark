import type { Request, Response } from 'express';
import { currentUser } from '../../common/auth';
import { parse } from '../../common/validate';
import {
  acceptInvitationSchema,
  ssoLoginSchema,
  ssoProviderParamSchema,
  ssoTokenSchema,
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
import * as sso from './auth.sso';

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

// תוספת של Claude: כניסה עם Google / Microsoft
export function ssoConfig(_req: Request, res: Response) {
  res.json(sso.ssoConfig());
}

export async function ssoLogin(req: Request, res: Response) {
  const { provider, idToken, code } = parse(ssoLoginSchema, req.body);
  res.json(await sso.ssoLogin(provider, idToken, code));
}

export async function ssoIdentities(req: Request, res: Response) {
  res.json(await sso.listIdentities(currentUser(req)));
}

export async function ssoLink(req: Request, res: Response) {
  const { provider, idToken } = parse(ssoTokenSchema, req.body);
  res.json(await sso.linkIdentity(currentUser(req), provider, idToken));
}

export async function ssoUnlink(req: Request, res: Response) {
  const { provider } = parse(ssoProviderParamSchema, req.params);
  res.json(await sso.unlinkIdentity(currentUser(req), provider));
}
