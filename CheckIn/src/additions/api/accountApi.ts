// תוספת של Claude: החשבון — סיסמה, אימות דו־שלבי, הזמנות, וכניסה עם Google / Microsoft
import api from '../../api/axiosInstance';
import type { AuthResponse, User } from '../../types/user';
import type { InvitationPreview, SsoIdentity, SsoProvider } from './types';

export async function forgotPassword(email: string): Promise<void> {
    await api.post('/auth/forgot-password', { email });
}

export async function resetPassword(token: string, password: string): Promise<void> {
    await api.post('/auth/reset-password', { token, password });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResponse> {
    const response = await api.post('/auth/change-password', { currentPassword, newPassword });
    return response.data;
}

export async function getMe(): Promise<User> {
    const response = await api.get('/auth/me');
    return response.data;
}

export async function setupTwoFactor(): Promise<{ secret: string; otpauthUrl: string }> {
    const response = await api.post('/auth/2fa/setup');
    return response.data;
}

export async function enableTwoFactor(code: string): Promise<User> {
    const response = await api.post('/auth/2fa/enable', { code });
    return response.data;
}

export async function disableTwoFactor(password: string): Promise<User> {
    const response = await api.post('/auth/2fa/disable', { password });
    return response.data;
}

export async function previewInvitation(token: string): Promise<InvitationPreview> {
    const response = await api.get(`/auth/invitations/${encodeURIComponent(token)}`);
    return response.data;
}

export async function acceptInvitation(data: { token: string; name: string; password: string }): Promise<AuthResponse> {
    const response = await api.post('/auth/invitations/accept', data);
    return response.data;
}

export async function getSsoConfig(): Promise<{ google: string | null; microsoft: string | null }> {
    const response = await api.get('/auth/sso/config');
    return response.data;
}

export async function ssoLogin(provider: SsoProvider, idToken: string, code?: string): Promise<AuthResponse> {
    const response = await api.post('/auth/sso/login', { provider, idToken, code });
    return response.data;
}

export async function getSsoIdentities(): Promise<SsoIdentity[]> {
    const response = await api.get('/auth/sso/identities');
    return response.data;
}

export async function linkSsoIdentity(provider: SsoProvider, idToken: string): Promise<SsoIdentity[]> {
    const response = await api.post('/auth/sso/identities', { provider, idToken });
    return response.data;
}

export async function unlinkSsoIdentity(provider: SsoProvider): Promise<SsoIdentity[]> {
    const response = await api.delete(`/auth/sso/identities/${provider}`);
    return response.data;
}
