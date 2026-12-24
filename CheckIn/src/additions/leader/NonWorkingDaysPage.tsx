// תוספת של Claude: חגים וימים שאינם ימי עבודה בצוות. ביום כזה אין דיווח חסר, ובחג העבודה משולמת ב־150%.
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { createNonWorkingDays, deleteNonWorkingDay, getNonWorkingDays } from '../api/teamToolsApi';
import type { NonWorkingDayType } from '../api/types';
import { currentMonth, dateLabel, errorMessage } from '../shared/format';
import { DAY_TYPE_LABELS } from '../shared/labels';
import MonthSwitcher from '../shared/MonthSwitcher';

interface DaysForm {
    fromDate: string;
    toDate: string;
    type: NonWorkingDayType;
    note: string;
}

export default function NonWorkingDaysPage() {
    const [month, setMonth] = useState(currentMonth);
    const queryClient = useQueryClient();
    const { data, isLoading } = useQuery({ queryKey: ['nonWorkingDays', month], queryFn: () => getNonWorkingDays(month) });
    const [actionError, setActionError] = useState<string | null>(null);
    const { register, handleSubmit, reset, control, setError, formState: { errors, isSubmitting } } = useForm<DaysForm>({
        defaultValues: { fromDate: '', toDate: '', type: 'HOLIDAY', note: '' },
    });
    const fromDate = useWatch({ control, name: 'fromDate' });
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['nonWorkingDays'] });

    async function add(values: DaysForm) {
        try {
            await createNonWorkingDays({ fromDate: values.fromDate, toDate: values.toDate || undefined, type: values.type, note: values.note || undefined });
            reset();
            setMonth(values.fromDate.slice(0, 7));
            await refresh();
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    async function remove(id: number) {
        setActionError(null);
        try {
            await deleteNonWorkingDay(id);
            await refresh();
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    return (
        <div className="page">
            <h1 className="page-title">חגים וימים שאינם ימי עבודה</h1>
            <form className="panel" onSubmit={handleSubmit(add)} noValidate>
                <h2 className="section-title">הוספה</h2>
                <div className="row">
                    <div className="col-sm-6">
                        <MyInput label="מתאריך" type="date" {...register('fromDate', { required: 'יש לבחור תאריך' })} error={errors.fromDate?.message} />
                    </div>
                    <div className="col-sm-6">
                        <MyInput label="עד תאריך (לטווח ימים)" type="date" min={fromDate || undefined}
                            {...register('toDate', { validate: (value) => !value || !fromDate || value >= fromDate || 'תאריך הסיום לפני תאריך ההתחלה' })}
                            error={errors.toDate?.message} />
                    </div>
                </div>
                <div className="mb-3">
                    <label className="form-label" htmlFor="day-type">סוג</label>
                    <select id="day-type" className="form-select" {...register('type')}>
                        {Object.entries(DAY_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
                <MyInput label="הערה (למשל: ראש השנה)" type="text" maxLength={200} {...register('note')} />
                {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                <button className="btn btn-primary" type="submit" disabled={isSubmitting}>שמירה</button>
            </form>

            <MonthSwitcher month={month} onChange={setMonth} />
            {actionError && <p className="alert alert-danger py-2">{actionError}</p>}
            {isLoading && <p className="loading">טוען...</p>}
            {data && data.length === 0 && <p className="empty-state">אין ימים מסומנים בחודש הזה</p>}
            {data && data.length > 0 && (
                <table className="table align-middle data-table" style={{ maxWidth: 720 }}>
                    <thead><tr><th>תאריך</th><th>סוג</th><th>הערה</th><th></th></tr></thead>
                    <tbody>
                        {data.map((day) => (
                            <tr key={day.id}>
                                <td>{dateLabel(day.date)}</td>
                                <td>{DAY_TYPE_LABELS[day.type]}</td>
                                <td>{day.note ?? '-'}</td>
                                <td><button className="btn btn-outline-danger btn-sm" type="button" onClick={() => remove(day.id)}>הסרה</button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
