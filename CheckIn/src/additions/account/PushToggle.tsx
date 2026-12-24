// תוספת של Claude: הפעלת התראות בדפדפן הזה
import { useEffect, useState } from 'react';
import type { Role } from '../../types/user';
import { currentSubscription, disablePush, enablePush, pushSupported } from '../shared/pushNotifications';
import { errorMessage } from '../shared/format';

const WHAT_YOU_GET: Record<Role, string> = {
    EMPLOYEE: 'בדיקות הזמינות יגיעו כהתראה גם כשהאתר סגור או ממוזער.',
    TEAM_LEADER: 'תקבלו התראה על כל בקשה חדשה מהצוות.',
    ORG_ADMIN: 'התראות על פעולות שדורשות את תשומת לבכם.',
};

export default function PushToggle({ role }: { role: Role }) {
    const [enabled, setEnabled] = useState<boolean | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        currentSubscription().then((s) => setEnabled(Boolean(s))).catch(() => setEnabled(false));
    }, []);

    if (role === 'ORG_ADMIN' || !pushSupported()) return null;

    async function toggle() {
        setMessage(null);
        setBusy(true);
        try {
            if (enabled) {
                await disablePush();
                setEnabled(false);
            } else {
                const problem = await enablePush();
                if (problem) setMessage(problem);
                else setEnabled(true);
            }
        } catch (err) {
            setMessage(errorMessage(err, 'לא הצלחנו לשנות את ההתראות. נא לנסות שוב.'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="panel" aria-labelledby="push-title">
            <h2 className="section-title" id="push-title">התראות</h2>
            <p className="text-muted">{WHAT_YOU_GET[role]}</p>
            <button className={`btn ${enabled ? 'btn-outline-danger' : 'btn-primary'}`} type="button" disabled={busy || enabled === null} onClick={toggle}>
                {enabled ? 'כיבוי ההתראות בדפדפן הזה' : 'הפעלת התראות'}
            </button>
            {message && <p className="alert alert-warning py-2 mt-2">{message}</p>}
        </section>
    );
}
