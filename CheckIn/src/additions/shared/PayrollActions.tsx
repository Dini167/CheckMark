// תוספת של Claude: נעילת חודש וייצוא — אותו רכיב לראש צוות ולמנהל ארגון
import { useState } from 'react';
import { errorMessage } from './format';

export default function PayrollActions({ isLocked, canLock, onLock, onExport, lockLabel }: {
    isLocked: boolean;
    canLock: boolean;
    onLock: () => Promise<unknown>;
    onExport: (format: 'xlsx' | 'csv') => Promise<void>;
    lockLabel: string;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function run(action: () => Promise<unknown>) {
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

    function confirmLock() {
        if (window.confirm('אחרי הנעילה לא אפשר לשנות שעות ושכר בחודש הזה. לנעול?')) void run(onLock);
    }

    return (
        <div className="mb-3">
            <div className="d-flex flex-wrap gap-2">
                {!isLocked && (
                    <button className="btn btn-primary" type="button" disabled={busy || !canLock} onClick={confirmLock}>{lockLabel}</button>
                )}
                <button className="btn btn-outline-primary" type="button" disabled={busy || !isLocked} onClick={() => run(() => onExport('xlsx'))}>הורדה לאקסל</button>
                <button className="btn btn-outline-primary" type="button" disabled={busy || !isLocked} onClick={() => run(() => onExport('csv'))}>הורדה ל־CSV (לתוכנת שכר)</button>
            </div>
            {!isLocked && !canLock && <p className="text-muted small mt-2">אפשר לנעול רק חודש שהסתיים.</p>}
            {!isLocked && <p className="text-muted small mt-2">הייצוא נפתח אחרי הנעילה, כדי שהקובץ יהיה סופי וזהה למה שאושר.</p>}
            {error && <p className="alert alert-danger py-2 mt-2">{error}</p>}
        </div>
    );
}
