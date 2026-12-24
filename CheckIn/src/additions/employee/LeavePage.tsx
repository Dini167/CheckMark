// תוספת של Claude: ההיעדרויות שלי — יתרת חופשה, בקשה חדשה ורשימת הבקשות
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { cancelLeave, getMyLeave, requestLeave } from '../api/leaveApi';
import type { LeaveType } from '../api/types';
import { dateLabel, errorMessage } from '../shared/format';
import { LEAVE_TYPE_LABELS } from '../shared/labels';
import StatCard from '../shared/StatCard';
import StatusBadge from '../shared/StatusBadge';

interface LeaveFormValues {
    type: LeaveType;
    fromDate: string;
    toDate: string;
    note: string;
}

export default function LeavePage() {
    const [year] = useState(() => new Date().getFullYear());
    const queryClient = useQueryClient();
    const { data, isLoading, error } = useQuery({ queryKey: ['myLeave', year], queryFn: () => getMyLeave(year) });
    const [message, setMessage] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const { register, handleSubmit, control, reset, setError, formState: { errors, isSubmitting } } = useForm<LeaveFormValues>({
        defaultValues: { type: 'VACATION', fromDate: '', toDate: '', note: '' },
    });
    const fromDate = useWatch({ control, name: 'fromDate' });

    const refresh = () => queryClient.invalidateQueries({ queryKey: ['myLeave'] });

    async function submit(values: LeaveFormValues) {
        setMessage(null);
        try {
            const created = await requestLeave({ ...values, note: values.note || undefined });
            setMessage(`הבקשה נשלחה לראש הצוות (${created.workDays} ימי עבודה)`);
            reset();
            await refresh();
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    async function cancel(id: number) {
        setActionError(null);
        try {
            await cancelLeave(id);
            await refresh();
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    return (
        <div className="page">
            <h1 className="page-title">ההיעדרויות שלי</h1>
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת ההיעדרויות</p>}

            {data && (
                <div className="stat-grid">
                    <StatCard label={`ימי חופשה ב־${year}`} value={data.balance.entitlement} />
                    <StatCard label="נוצלו" value={data.balance.used} />
                    <StatCard label="ממתינים לאישור" value={data.balance.pending} />
                    <StatCard label="נשארו" value={data.balance.remaining} warning={data.balance.remaining <= 2} />
                </div>
            )}

            <form className="panel" onSubmit={handleSubmit(submit)} noValidate>
                <h2 className="section-title">בקשה חדשה</h2>
                <div className="mb-3">
                    <label className="form-label" htmlFor="leave-type">סוג ההיעדרות</label>
                    <select id="leave-type" className="form-select" {...register('type')}>
                        {Object.entries(LEAVE_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
                <div className="row">
                    <div className="col-sm-6">
                        <MyInput label="מתאריך" type="date" {...register('fromDate', { required: 'יש לבחור תאריך' })} error={errors.fromDate?.message} />
                    </div>
                    <div className="col-sm-6">
                        <MyInput label="עד תאריך" type="date" min={fromDate || undefined}
                            {...register('toDate', {
                                required: 'יש לבחור תאריך',
                                validate: (value) => !fromDate || value >= fromDate || 'תאריך הסיום לפני תאריך ההתחלה',
                            })}
                            error={errors.toDate?.message} />
                    </div>
                </div>
                <MyInput label="הערה (לא חובה)" type="text" maxLength={300} {...register('note')} />
                <p className="text-muted small">נספרים רק ימי עבודה. סופי שבוע, חגים וימים שאינם ימי עבודה בצוות לא יורדים מהיתרה.</p>
                {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                {message && <p className="alert alert-success py-2" role="status">{message}</p>}
                <button className="btn btn-primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'שולח...' : 'שליחה לאישור'}</button>
            </form>

            <h2 className="section-title">הבקשות שלי השנה</h2>
            {actionError && <p className="alert alert-danger py-2">{actionError}</p>}
            {data && data.requests.length === 0 && <p className="empty-state">עדיין לא נשלחו בקשות</p>}
            {data && data.requests.length > 0 && (
                <table className="table align-middle data-table">
                    <thead>
                        <tr><th>סוג</th><th>תאריכים</th><th>ימי עבודה</th><th>סטטוס</th><th></th></tr>
                    </thead>
                    <tbody>
                        {data.requests.map((request) => (
                            <tr key={request.id}>
                                <td>{LEAVE_TYPE_LABELS[request.type]}</td>
                                <td>{dateLabel(request.fromDate)}{request.toDate !== request.fromDate && ` – ${dateLabel(request.toDate)}`}</td>
                                <td>{request.workDays}</td>
                                <td><StatusBadge status={request.status} /></td>
                                <td>
                                    {request.status === 'PENDING' && (
                                        <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => cancel(request.id)}>ביטול</button>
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
