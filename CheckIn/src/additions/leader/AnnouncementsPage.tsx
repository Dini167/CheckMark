// תוספת של Claude: הודעות לצוות — מופיעות לעובדים בדף הבית עד תאריך התפוגה
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { createAnnouncement, deleteAnnouncement, getAnnouncements } from '../api/teamToolsApi';
import { dateLabel, errorMessage } from '../shared/format';

interface AnnouncementForm {
    title: string;
    content: string;
    expiresAt: string;
}

export default function AnnouncementsPage() {
    const queryClient = useQueryClient();
    const { data, isLoading } = useQuery({ queryKey: ['announcements', 'all'], queryFn: () => getAnnouncements(true) });
    const [actionError, setActionError] = useState<string | null>(null);
    const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<AnnouncementForm>();
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['announcements'] });

    async function publish(values: AnnouncementForm) {
        try {
            await createAnnouncement({ title: values.title, content: values.content, expiresAt: values.expiresAt || undefined });
            reset();
            await refresh();
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    async function remove(id: number) {
        if (!window.confirm('למחוק את ההודעה?')) return;
        setActionError(null);
        try {
            await deleteAnnouncement(id);
            await refresh();
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    return (
        <div className="page">
            <h1 className="page-title">הודעות לצוות</h1>
            <form className="panel" onSubmit={handleSubmit(publish)} noValidate>
                <h2 className="section-title">הודעה חדשה</h2>
                <MyInput label="כותרת" type="text" maxLength={100} {...register('title', { required: 'יש להזין כותרת', minLength: { value: 2, message: 'כותרת קצרה מדי' } })} error={errors.title?.message} />
                <div className="mb-3">
                    <label className="form-label" htmlFor="announcement-content">תוכן</label>
                    <textarea id="announcement-content" className="form-control" rows={4} maxLength={1000}
                        {...register('content', { required: 'יש להזין תוכן', minLength: { value: 2, message: 'תוכן קצר מדי' } })} />
                    {errors.content && <span className="invalid-feedback d-block">{errors.content.message}</span>}
                </div>
                <MyInput label="להציג עד (לא חובה)" type="date" {...register('expiresAt')} />
                {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                <button className="btn btn-primary" type="submit" disabled={isSubmitting}>פרסום</button>
            </form>

            {actionError && <p className="alert alert-danger py-2">{actionError}</p>}
            {isLoading && <p className="loading">טוען...</p>}
            {data && data.length === 0 && <p className="empty-state">אין הודעות</p>}
            {data?.map((announcement) => (
                <article className="announcement" key={announcement.id} style={{ opacity: announcement.isActive ? 1 : 0.6 }}>
                    <h3>{announcement.title}</h3>
                    <p>{announcement.content}</p>
                    <small>
                        {announcement.expiresAt ? `מוצגת עד ${dateLabel(announcement.expiresAt)}` : 'מוצגת ללא הגבלה'}
                        {!announcement.isActive && ' · פג תוקף'}
                    </small>
                    <div><button className="btn btn-outline-danger btn-sm mt-2" type="button" onClick={() => remove(announcement.id)}>מחיקה</button></div>
                </article>
            ))}
        </div>
    );
}
