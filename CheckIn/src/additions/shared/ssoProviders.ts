/**
 * תוספת של Claude: קבלת אסימון זהות (ID token) מ־Google או מ־Microsoft.
 * הסקריפט של Google נטען רק כשצריך, וספריית Microsoft נטענת רק בלחיצה על הכפתור — כך האתר לא נהיה כבד.
 */
import type { SsoProvider } from '../api/types';

interface GoogleId {
    initialize(options: { client_id: string; callback: (response: { credential: string }) => void; ux_mode?: 'popup' }): void;
    renderButton(element: HTMLElement, options: Record<string, string | number>): void;
}

declare global {
    interface Window {
        google?: { accounts: { id: GoogleId } };
    }
}

let googleScript: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
    googleScript ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => {
            googleScript = null;
            reject(new Error('Google script failed to load'));
        };
        document.head.appendChild(script);
    });
    return googleScript;
}

/** Draws Google's own button in `element`; `onToken` gets the ID token after the user picks an account. */
export async function renderGoogleButton(element: HTMLElement, clientId: string, onToken: (idToken: string) => void, text: 'signin_with' | 'continue_with') {
    await loadGoogleScript();
    const id = window.google!.accounts.id;
    id.initialize({ client_id: clientId, callback: (response) => onToken(response.credential), ux_mode: 'popup' });
    element.replaceChildren();
    id.renderButton(element, { type: 'standard', theme: 'outline', size: 'large', text, locale: 'he', width: Math.min(element.clientWidth || 320, 400) });
}

/** Opens Microsoft's sign-in window and returns the ID token. */
export async function microsoftIdToken(clientId: string): Promise<string> {
    const { PublicClientApplication } = await import('@azure/msal-browser');
    const app = new PublicClientApplication({
        auth: {
            clientId,
            authority: 'https://login.microsoftonline.com/common',
            redirectUri: `${window.location.origin}/msal-redirect.html`,
        },
        cache: { cacheLocation: 'sessionStorage' },
    });
    await app.initialize();
    const result = await app.loginPopup({ scopes: ['openid', 'profile', 'email'], prompt: 'select_account' });
    return result.idToken;
}

export const PROVIDER_NAMES: Record<SsoProvider, string> = { GOOGLE: 'Google', MICROSOFT: 'Microsoft' };
