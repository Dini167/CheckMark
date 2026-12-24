// תוספת של Claude: תוצאת הבדיקה האוטומטית של אישור מחלה — רק תאריכים, שם, מנפיק וחתימה. אין כאן שום פרט רפואי.
import { useEffect } from 'react';
import { dateLabel } from '../shared/format';

export type SickNoteAiCheck =
    | { status: 'PENDING' }
    | { status: 'FAILED' }
    | {
        status: 'DONE';
        readable: boolean;
        isSickNote: boolean;
        nameOnDocument: string | null;
        fromDate: string | null;
        toDate: string | null;
        issueDate: string | null;
        issuerName: string | null;
        hasSignatureOrStamp: boolean;
        nameMatches: boolean | null;
        coversRequestedDates: boolean | null;
        findings: string[];
    };

const CHECK_AGAIN_MS = 4000;

export default function SickNoteCheck({ check, onPending }: { check: SickNoteAiCheck | null | undefined; onPending: () => void }) {
    const pending = check?.status === 'PENDING';
    useEffect(() => {
        if (!pending) return;
        const timer = setTimeout(onPending, CHECK_AGAIN_MS);
        return () => clearTimeout(timer);
    }, [pending, onPending]);

    if (!check) return null;
    if (check.status === 'PENDING') return <p className="sick-check text-muted">הבדיקה האוטומטית של המסמך רצה...</p>;
    if (check.status === 'FAILED') return <p className="sick-check text-muted">הבדיקה האוטומטית לא הצליחה — יש לעיין במסמך.</p>;

    const allGood = check.findings.length === 0;
    return (
        <div className={`sick-check ${allGood ? 'is-ok' : 'is-warning'}`} role="note">
            <p className="sick-check-title">{allGood ? '✓ בדיקה אוטומטית: המסמך תואם לבקשה' : '! בדיקה אוטומטית: כדאי לשים לב'}</p>
            {check.readable && (
                <p className="mb-1 small">
                    {check.fromDate && check.toDate ? `תאריכים במסמך: ${dateLabel(check.fromDate)}–${dateLabel(check.toDate)}` : 'בלי תאריכים במסמך'}
                    {check.issuerName && ` · הונפק ע"י ${check.issuerName}`}
                    {check.issueDate && ` · בתאריך ${dateLabel(check.issueDate)}`}
                </p>
            )}
            {!allGood && <ul className="mb-1 small">{check.findings.map((f) => <li key={f}>{f}</li>)}</ul>}
            <p className="mb-0 small text-muted">זו בדיקת עזר. ההחלטה שלך, אחרי עיון במסמך.</p>
        </div>
    );
}
