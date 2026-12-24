// תוספת של Claude: צוותים והזמנות. ראש צוות ומנהל ארגון מצטרפים רק בהזמנה אישית במייל.
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { createInvitation, getInvitations, getOrganization, revokeInvitation } from '../api/organizationApi';
import type { CreatedInvitation } from '../api/types';
import { dateLabel, errorMessage } from '../shared/format';

interface InviteForm {
    email: string;
    role: 'TEAM_LEADER' | 'ORG_ADMIN';
    teamName: string;
    hourlyRate: number;
}

const INVITATION_STATUS = { PENDING: 'ממתינה', ACCEPTED: 'התקבלה', EXPIRED: 'פג תוקף' } as const;

function CreatedLink({ invitation }: { invitation: CreatedInvitation }) {
    const [copied, setCopied] = useState(false);
    async function copy() {
        await navigator.clipboard.writeText(invitation.inviteUrl);
        setCopied(true);
    }
    return (
        <div className="alert alert-success" role="status">
            <p className="mb-2">
                {invitation.emailSent
                    ? `ההזמנה נשלחה במייל ל־${invitation.email}. אפשר גם להעתיק את הקישור:`
                    : 'שירות המיילים לא הוגדר, אז צריך לשלוח את הקישור ידנית. הוא מוצג פעם אחת בלבד:'}
            </p>
            <div className="copy-field">
                <label className="visually-hidden" htmlFor="invite-url">קישור ההזמנה</label>
                <input id="invite-url" className="form-control" readOnly value={invitation.inviteUrl} onFocus={(e) => e.target.select()} />
                <button className="btn btn-outline-primary" type="button" onClick={copy}>{copied ? 'הועתק' : 'העתקה'}</button>
            </div>
        </div>
    );
}

export default function TeamsPage() {
    const queryClient = useQueryClient();
    const organization = useQuery({ queryKey: ['organization'], queryFn: getOrganization });
    const invitations = useQuery({ queryKey: ['invitations'], queryFn: getInvitations });
    const [created, setCreated] = useState<CreatedInvitation | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const { register, handleSubmit, control, reset, setError, formState: { errors, isSubmitting } } = useForm<InviteForm>({
        shouldUnregister: true,
        defaultValues: { email: '', role: 'TEAM_LEADER', teamName: '' },
    });
    const role = useWatch({ control, name: 'role' });

    async function invite(values: InviteForm) {
        setCreated(null);
        try {
            const result = await createInvitation(values.role === 'TEAM_LEADER'
                ? { email: values.email, role: values.role, teamName: values.teamName, hourlyRate: values.hourlyRate }
                : { email: values.email, role: values.role });
            setCreated(result);
            reset();
            await queryClient.invalidateQueries({ queryKey: ['invitations'] });
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    async function revoke(id: number) {
        setActionError(null);
        try {
            await revokeInvitation(id);
            await queryClient.invalidateQueries({ queryKey: ['invitations'] });
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    return (
        <div className="page">
            <h1 className="page-title">צוותים והזמנות</h1>

            <h2 className="section-title">הצוותים בארגון</h2>
            {organization.isLoading && <p className="loading">טוען...</p>}
            {organization.data && organization.data.teams.length === 0 && <p className="empty-state">עדיין אין צוותים</p>}
            {organization.data && organization.data.teams.length > 0 && (
                <table className="table align-middle data-table">
                    <thead><tr><th>צוות</th><th>ראש הצוות</th><th>אנשים</th><th>קוד הצטרפות לעובדים</th></tr></thead>
                    <tbody>
                        {organization.data.teams.map((team) => (
                            <tr key={team.id}>
                                <td>{team.name}</td>
                                <td>{team.leader.name}</td>
                                <td>{team.memberCount}</td>
                                <td><code dir="ltr">{team.joinCode}</code></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            <form className="panel" onSubmit={handleSubmit(invite)} noValidate>
                <h2 className="section-title">הזמנה חדשה</h2>
                <div className="mb-3">
                    <label className="form-label" htmlFor="invite-role">תפקיד</label>
                    <select id="invite-role" className="form-select" {...register('role')}>
                        <option value="TEAM_LEADER">ראש צוות (נפתח לו צוות חדש)</option>
                        <option value="ORG_ADMIN">מנהל ארגון נוסף</option>
                    </select>
                </div>
                <MyInput label="אימייל" type="email" dir="ltr" {...register('email', { required: 'יש להזין אימייל', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'כתובת אימייל לא תקינה' } })} error={errors.email?.message} />
                {role === 'TEAM_LEADER' && (
                    <div className="row">
                        <div className="col-sm-7">
                            <MyInput label="שם הצוות" type="text" maxLength={80} {...register('teamName', { required: 'יש להזין שם צוות', minLength: { value: 2, message: 'שם קצר מדי' } })} error={errors.teamName?.message} />
                        </div>
                        <div className="col-sm-5">
                            <MyInput label="שכר שעתי של ראש הצוות" type="number" min={0} max={1000} step="0.01"
                                {...register('hourlyRate', { required: 'יש להזין שכר', valueAsNumber: true, min: { value: 0, message: 'לא פחות מ־0' }, max: { value: 1000, message: 'עד 1000' } })}
                                error={errors.hourlyRate?.message} />
                        </div>
                    </div>
                )}
                {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                <button className="btn btn-primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'שולח...' : 'שליחת הזמנה'}</button>
                <p className="text-muted small mt-2 mb-0">הקישור תקף לשבעה ימים ולשימוש אחד.</p>
            </form>
            {created && <CreatedLink invitation={created} />}

            <h2 className="section-title">הזמנות שנשלחו</h2>
            {actionError && <p className="alert alert-danger py-2">{actionError}</p>}
            {invitations.data && invitations.data.length === 0 && <p className="empty-state">אין הזמנות</p>}
            {invitations.data && invitations.data.length > 0 && (
                <table className="table align-middle data-table">
                    <thead><tr><th>אימייל</th><th>תפקיד</th><th>צוות</th><th>סטטוס</th><th>בתוקף עד</th><th></th></tr></thead>
                    <tbody>
                        {invitations.data.map((inv) => (
                            <tr key={inv.id}>
                                <td dir="ltr" className="text-end">{inv.email}</td>
                                <td>{inv.role === 'TEAM_LEADER' ? 'ראש צוות' : 'מנהל ארגון'}</td>
                                <td>{inv.teamName ?? '-'}</td>
                                <td>{INVITATION_STATUS[inv.status]}</td>
                                <td>{dateLabel(inv.expiresAt)}</td>
                                <td>{inv.status === 'PENDING' && <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => revoke(inv.id)}>ביטול</button>}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
