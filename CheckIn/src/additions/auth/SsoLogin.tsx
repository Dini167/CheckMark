// תוספת של Claude: כניסה עם Google / Microsoft בעמוד ההתחברות, כולל קוד אימות למנהלים שהפעילו אותו
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ApiError } from '../../api/ApiError';
import { useAuth } from '../../hooks/useAuth';
import { getHomePath } from '../../utils/getHomePath';
import { ssoLogin } from '../api/accountApi';
import type { SsoProvider } from '../api/types';
import { errorMessage } from '../shared/format';
import SsoButtons from '../shared/SsoButtons';
import { useSsoConfig } from '../shared/useSsoConfig';

export default function SsoLogin() {
    const { data: config } = useSsoConfig();
    const { login } = useAuth();
    const navigate = useNavigate();
    const [pending, setPending] = useState<{ provider: SsoProvider; idToken: string } | null>(null);
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    if (!config || (!config.google && !config.microsoft)) return null;

    async function signIn(provider: SsoProvider, idToken: string, twoFactorCode?: string) {
        setError(null);
        setBusy(true);
        try {
            const res = await ssoLogin(provider, idToken, twoFactorCode);
            login(res);
            navigate(getHomePath(res.user, res.token));
        } catch (err) {
            if (err instanceof ApiError && err.code === 'TWO_FACTOR_REQUIRED') setPending({ provider, idToken });
            else setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <p className="sso-divider">או</p>
            {pending ? (
                <form onSubmit={(e) => { e.preventDefault(); void signIn(pending.provider, pending.idToken, code); }}>
                    <label className="form-label" htmlFor="sso-code">קוד מאפליקציית האימות</label>
                    <input id="sso-code" className="form-control mb-2" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" autoFocus
                        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                    <button className="btn btn-primary w-100" type="submit" disabled={busy || code.length !== 6}>אישור</button>
                </form>
            ) : (
                <SsoButtons onToken={signIn} />
            )}
            {error && <p className="alert alert-danger py-2 mt-2">{error}</p>}
        </>
    );
}
