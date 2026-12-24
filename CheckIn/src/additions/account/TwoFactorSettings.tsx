// תוספת של Claude: אימות דו־שלבי למנהלים — קוד מאפליקציה (Google Authenticator וכו') בכל כניסה
import { useState } from 'react';
import QRCode from 'qrcode';
import { useAuth } from '../../hooks/useAuth';
import { disableTwoFactor, enableTwoFactor, setupTwoFactor } from '../api/accountApi';
import { errorMessage } from '../shared/format';

export default function TwoFactorSettings() {
    const { user, token, login } = useAuth();
    const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    if (!user || !token) return null;

    async function run(action: () => Promise<void>) {
        setError(null);
        setBusy(true);
        try {
            await action();
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    const start = () => run(async () => {
        const result = await setupTwoFactor();
        setSetup({ secret: result.secret, qr: await QRCode.toDataURL(result.otpauthUrl, { width: 360, margin: 1 }) });
    });

    const confirm = () => run(async () => {
        login({ token, user: await enableTwoFactor(code) });
        setSetup(null);
        setCode('');
    });

    const turnOff = () => run(async () => {
        login({ token, user: await disableTwoFactor(password) });
        setPassword('');
    });

    return (
        <section className="panel" aria-labelledby="two-factor-title">
            <h2 className="section-title" id="two-factor-title">אימות דו־שלבי</h2>
            <p className="text-muted">למנהלים יש גישה לנתוני שכר של אחרים, ולכן מומלץ להוסיף קוד מהטלפון בכל כניסה.</p>
            {user.twoFactorEnabled ? (
                <>
                    <p className="badge-soft">פעיל</p>
                    <div className="d-flex flex-wrap gap-2 align-items-end mt-2">
                        <div>
                            <label className="form-label" htmlFor="two-factor-password">סיסמה (לכיבוי)</label>
                            <input id="two-factor-password" className="form-control" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                        </div>
                        <button className="btn btn-outline-danger" type="button" disabled={busy || !password} onClick={turnOff}>כיבוי</button>
                    </div>
                </>
            ) : setup ? (
                <>
                    <div className="qr-box">
                        <img src={setup.qr} alt="קוד QR לסריקה באפליקציית האימות" />
                        <div>
                            <p className="mb-1">1. סורקים את הקוד באפליקציית אימות.</p>
                            <p className="mb-1">אי אפשר לסרוק? מקלידים באפליקציה: <code dir="ltr">{setup.secret}</code></p>
                            <p className="mb-0">2. מקלידים כאן את 6 הספרות שהאפליקציה מציגה.</p>
                        </div>
                    </div>
                    <div className="d-flex flex-wrap gap-2 align-items-end">
                        <div>
                            <label className="form-label" htmlFor="two-factor-code">קוד מהאפליקציה</label>
                            <input id="two-factor-code" className="form-control" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr"
                                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                        </div>
                        <button className="btn btn-primary" type="button" disabled={busy || code.length !== 6} onClick={confirm}>הפעלה</button>
                    </div>
                </>
            ) : (
                <button className="btn btn-primary" type="button" disabled={busy} onClick={start}>הפעלת אימות דו־שלבי</button>
            )}
            {error && <p className="alert alert-danger py-2 mt-3">{error}</p>}
        </section>
    );
}
