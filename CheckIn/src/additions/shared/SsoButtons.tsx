// תוספת של Claude: כפתורי Google ו־Microsoft. מוצגים רק אם השרת הוגדר עם מזהה לקוח.
import { useEffect, useRef, useState } from 'react';
import type { SsoProvider } from '../api/types';
import { microsoftIdToken, renderGoogleButton } from './ssoProviders';
import { useSsoConfig } from './useSsoConfig';

export default function SsoButtons({ onToken, only, text = 'signin_with' }: {
    onToken: (provider: SsoProvider, idToken: string) => void;
    only?: SsoProvider[];
    text?: 'signin_with' | 'continue_with';
}) {
    const { data: config } = useSsoConfig();
    const googleBox = useRef<HTMLDivElement>(null);
    const [error, setError] = useState<string | null>(null);
    const showGoogle = Boolean(config?.google) && (!only || only.includes('GOOGLE'));
    const showMicrosoft = Boolean(config?.microsoft) && (!only || only.includes('MICROSOFT'));
    // the latest callback, so Google's button (drawn once) always calls the current one
    const callback = useRef(onToken);
    useEffect(() => {
        callback.current = onToken;
    });

    useEffect(() => {
        if (!showGoogle || !googleBox.current || !config?.google) return;
        renderGoogleButton(googleBox.current, config.google, (token) => callback.current('GOOGLE', token), text)
            .catch(() => setError('לא הצלחנו לטעון את הכניסה עם Google'));
    }, [showGoogle, config?.google, text]);

    async function microsoft() {
        setError(null);
        try {
            callback.current('MICROSOFT', await microsoftIdToken(config!.microsoft!));
        } catch (err) {
            const code = (err as { errorCode?: string }).errorCode;
            if (code !== 'user_cancelled') setError('הכניסה עם Microsoft לא הושלמה');
        }
    }

    if (!showGoogle && !showMicrosoft) return null;
    return (
        <div className="sso-buttons">
            {showGoogle && <div ref={googleBox} />}
            {showMicrosoft && (
                <button className="btn btn-outline-primary w-100" type="button" onClick={microsoft}>
                    {text === 'signin_with' ? 'כניסה עם Microsoft' : 'המשך עם Microsoft'}
                </button>
            )}
            {error && <p className="alert alert-danger py-2 mb-0">{error}</p>}
        </div>
    );
}
