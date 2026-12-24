// תוספת של Claude: הגדרות הארגון — שם, שבוע עבודה (קובע את חישוב השעות הנוספות) וימי חופשה
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { getOrganization, updateOrganization } from '../api/organizationApi';
import type { WorkWeek } from '../api/types';
import { errorMessage } from '../shared/format';
import { WEEKDAY_NAMES, WORK_WEEK_LABELS } from '../shared/labels';

interface SettingsForm {
    name: string;
    workWeek: WorkWeek;
    shortDay: number;
    vacationDaysPerYear: number;
}

export default function OrganizationSettingsPage() {
    const queryClient = useQueryClient();
    const { data } = useQuery({ queryKey: ['organization'], queryFn: getOrganization });
    const [saved, setSaved] = useState(false);
    const { register, handleSubmit, reset, control, setError, formState: { errors, isSubmitting } } = useForm<SettingsForm>();
    const workWeek = useWatch({ control, name: 'workWeek' });

    useEffect(() => {
        if (data) reset({ name: data.name, workWeek: data.workWeek, shortDay: data.shortDay, vacationDaysPerYear: data.vacationDaysPerYear });
    }, [data, reset]);

    async function save(values: SettingsForm) {
        setSaved(false);
        try {
            const updated = await updateOrganization({ ...values, shortDay: Number(values.shortDay) });
            queryClient.setQueryData(['organization'], updated);
            setSaved(true);
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    return (
        <div className="page">
            <h1 className="page-title">הגדרות הארגון</h1>
            {!data && <p className="loading">טוען...</p>}
            {data && (
                <form className="panel" onSubmit={handleSubmit(save)} noValidate>
                    <MyInput label="שם הארגון" type="text" maxLength={80} {...register('name', { required: 'יש להזין שם', minLength: { value: 2, message: 'שם קצר מדי' } })} error={errors.name?.message} />
                    <div className="mb-3">
                        <label className="form-label" htmlFor="work-week">שבוע העבודה</label>
                        <select id="work-week" className="form-select" {...register('workWeek')}>
                            {Object.entries(WORK_WEEK_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </div>
                    {workWeek === 'PRIVATE_5' && (
                        <div className="mb-3">
                            <label className="form-label" htmlFor="short-day">היום המקוצר בשבוע</label>
                            <select id="short-day" className="form-select" {...register('shortDay', { valueAsNumber: true })}>
                                {WEEKDAY_NAMES.slice(0, 5).map((name, index) => <option key={name} value={index}>{name}</option>)}
                            </select>
                        </div>
                    )}
                    <MyInput label="ימי חופשה בשנה (ברירת מחדל לכל עובד)" type="number" min={0} max={60}
                        {...register('vacationDaysPerYear', { valueAsNumber: true, min: { value: 0, message: 'לא פחות מ־0' }, max: { value: 60, message: 'עד 60' } })}
                        error={errors.vacationDaysPerYear?.message} />
                    <p className="text-muted small">
                        לפי חוק חופשה שנתית, בשבוע של 5 ימים: 12 ימי עבודה בשנים הראשונות. ראש הצוות יכול לשנות לעובד מסוים.
                    </p>
                    {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                    {saved && <p className="alert alert-success py-2" role="status">נשמר</p>}
                    <button className="btn btn-primary" type="submit" disabled={isSubmitting}>שמירה</button>
                </form>
            )}
        </div>
    );
}
