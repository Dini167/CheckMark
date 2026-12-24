// תוספת של Claude: חיבור חשבון Google או Microsoft, כדי להיכנס בפעם הבאה בלחיצה אחת
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSsoIdentities, linkSsoIdentity, unlinkSsoIdentity } from '../api/accountApi';
import type { SsoProvider } from '../api/types';
import { errorMessage } from '../shared/format';
import SsoButtons from '../shared/SsoButtons';
import { useSsoConfig } from '../shared/useSsoConfig';
import { PROVIDER_NAMES } from '../shared/ssoProviders';

export default function LinkedAccounts() {
    const { data: config } = useSsoConfig();
    const queryClient = useQueryClient();
    const { data: identities } = useQuery({ queryKey: ['ssoIdentities'], queryFn: getSsoIdentities });
    const [error, setError] = useState<string | null>(null);
    if (!config || (!config.google && !config.microsoft)) return null;

    const linked = new Set(identities?.map((i) => i.provider));
    const missing = (['GOOGLE', 'MICROSOFT'] as SsoProvider[]).filter((p) => !linked.has(p));

    async function run(action: () => Promise<unknown>) {
        setError(null);
        try {
            queryClient.setQueryData(['ssoIdentities'], await action());
        } catch (err) {
            setError(errorMessage(err));
        }
    }

    return (
        <section className="panel" aria-labelledby="linked-title">
            <h2 className="section-title" id="linked-title">כניסה עם Google או Microsoft</h2>
            {identities?.map((identity) => (
                <div className="d-flex align-items-center gap-3 mb-2" key={identity.provider}>
                    <span>{PROVIDER_NAMES[identity.provider]} מחובר{identity.email && <> (<span dir="ltr">{identity.email}</span>)</>}</span>
                    <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => run(() => unlinkSsoIdentity(identity.provider))}>ניתוק</button>
                </div>
            ))}
            {missing.length > 0 && (
                <>
                    <p className="text-muted mb-1">אחרי החיבור אפשר להיכנס לאתר גם עם החשבון הזה.</p>
                    <SsoButtons only={missing} text="continue_with" onToken={(provider, idToken) => run(() => linkSsoIdentity(provider, idToken))} />
                </>
            )}
            {error && <p className="alert alert-danger py-2 mt-2">{error}</p>}
        </section>
    );
}
