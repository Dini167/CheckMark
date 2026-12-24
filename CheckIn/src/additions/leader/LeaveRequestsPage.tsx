// תוספת של Claude: בקשות היעדרות של הצוות — אישור, דחייה ומכסת חופשה לכל עובד
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getTeamLeave, reviewLeave, setVacationEntitlement } from '../api/leaveApi';
import type { LeaveRequest, VacationBalance } from '../api/types';
import { dateLabel, errorMessage } from '../shared/format';
import { LEAVE_TYPE_LABELS } from '../shared/labels';
import StatusBadge from '../shared/StatusBadge';

type Row = LeaveRequest & { balance: VacationBalance };

function EntitlementEditor({ row, onSaved }: { row: Row; onSaved: () => void }) {
    const [value, setValue] = useState(String(row.balance.entitlement));
    const [error, setError] = useState<string | null>(null);
    async function save() {
        setError(null);
        try {
            await setVacationEntitlement(row.user.id, value === '' ? null : Number(value));
            onSaved();
        } catch (err) {
            setError(errorMessage(err));
        }
    }
    return (
        <div className="d-flex align-items-center gap-2">
            <label className="visually-hidden" htmlFor={`entitlement-${row.id}`}>ימי חופשה בשנה ל{row.user.name}</label>
            <input id={`entitlement-${row.id}`} className="form-control form-control-sm" style={{ width: 80 }} type="number" min={0} max={60}
                value={value} onChange={(e) => setValue(e.target.value)} />
            <button className="btn btn-outline-primary btn-sm" type="button" onClick={save}>שמירה</button>
            {error && <span className="text-danger small">{error}</span>}
        </div>
    );
}

export default function LeaveRequestsPage() {
    const queryClient = useQueryClient();
    const [showAll, setShowAll] = useState(false);
    const { data, isLoading, error } = useQuery({
        queryKey: ['teamLeave', showAll],
        queryFn: () => getTeamLeave(showAll ? undefined : 'PENDING'),
    });
    const [actionError, setActionError] = useState<string | null>(null);
    const [savingId, setSavingId] = useState<number | null>(null);
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['teamLeave'] });

    async function review(id: number, decision: 'APPROVED' | 'REJECTED') {
        setActionError(null);
        setSavingId(id);
        try {
            await reviewLeave(id, decision);
            await refresh();
        } catch (err) {
            setActionError(errorMessage(err));
        } finally {
            setSavingId(null);
        }
    }

    return (
        <div className="page">
            <h1 className="page-title">בקשות היעדרות</h1>
            <div className="form-check form-switch mb-3">
                <input className="form-check-input" type="checkbox" role="switch" id="leave-show-all" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
                <label className="form-check-label" htmlFor="leave-show-all">להציג גם בקשות שכבר טופלו</label>
            </div>
            {actionError && <p className="alert alert-danger py-2">{actionError}</p>}
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת הבקשות</p>}
            {data && data.length === 0 && <p className="empty-state">אין בקשות שממתינות לאישור</p>}
            {data && data.length > 0 && (
                <table className="table align-middle data-table">
                    <thead>
                        <tr><th>עובד</th><th>סוג</th><th>תאריכים</th><th>ימי עבודה</th><th>יתרת חופשה</th><th>סטטוס</th><th>פעולות</th></tr>
                    </thead>
                    <tbody>
                        {data.map((row) => (
                            <tr key={row.id}>
                                <td>{row.user.name}{row.note && <small className="d-block text-muted">{row.note}</small>}</td>
                                <td>{LEAVE_TYPE_LABELS[row.type]}</td>
                                <td>{dateLabel(row.fromDate)}{row.toDate !== row.fromDate && ` – ${dateLabel(row.toDate)}`}</td>
                                <td>{row.workDays}</td>
                                <td>
                                    {row.balance.remaining} מתוך {row.balance.entitlement}
                                    {row.status === 'PENDING' && <EntitlementEditor row={row} onSaved={refresh} />}
                                </td>
                                <td><StatusBadge status={row.status} /></td>
                                <td>
                                    {row.status === 'PENDING' && (
                                        <>
                                            <button className="btn btn-success btn-sm row-action" type="button" disabled={savingId === row.id} onClick={() => review(row.id, 'APPROVED')}>אישור</button>
                                            <button className="btn btn-outline-danger btn-sm row-action" type="button" disabled={savingId === row.id} onClick={() => review(row.id, 'REJECTED')}>דחייה</button>
                                        </>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
