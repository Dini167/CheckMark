// תוספת של Claude: הצטרפות לארגון מקישור ההזמנה (ראש צוות או מנהל ארגון)
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { useAuth } from '../../hooks/useAuth';
import { getHomePath } from '../../utils/getHomePath';
import { acceptInvitation, previewInvitation } from '../api/accountApi';
import { passwordRules } from '../account/passwordRules';
import { errorMessage } from '../shared/format';

interface AcceptForm {
    name: string;
    password: string;
}

export default function AcceptInvitationPage() {
    const { token = '' } = useParams();
    const navigate = useNavigate();
    const { login } = useAuth();
    const invitation = useQuery({ queryKey: ['invitation', token], queryFn: () => previewInvitation(token), retry: false });
    const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<AcceptForm>();

    async function submit(values: AcceptForm) {
        try {
            const res = await acceptInvitation({ token, ...values });
            login(res);
            navigate(getHomePath(res.user, res.token));
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    return (
        <div className="auth-card">
            <h1 className="auth-title">הצטרפות</h1>
            {invitation.isLoading && <p className="loading">בודק את ההזמנה...</p>}
            {invitation.error && (
                <p className="alert alert-danger">{errorMessage(invitation.error, 'ההזמנה לא נמצאה')}. אפשר לבקש ממנהל הארגון הזמנה חדשה.</p>
            )}
            {invitation.data && (
                <form onSubmit={handleSubmit(submit)} noValidate>
                    <p>
                        הוזמנת להצטרף ל<strong>{invitation.data.organizationName}</strong>{' '}
                        {invitation.data.role === 'TEAM_LEADER' ? `כראש הצוות "${invitation.data.teamName}"` : 'כמנהל ארגון'}.
                    </p>
                    <p className="text-muted small">החשבון ייפתח עם הכתובת <span dir="ltr">{invitation.data.email}</span></p>
                    <MyInput label="שם מלא" type="text" autoComplete="name"
                        {...register('name', { required: 'יש להזין שם מלא', minLength: { value: 2, message: 'שם חייב להכיל לפחות 2 תווים' }, maxLength: { value: 30, message: 'שם יכול להכיל עד 30 תווים' } })}
                        error={errors.name?.message} />
                    <MyInput label="סיסמה" type="password" autoComplete="new-password" {...register('password', passwordRules)} error={errors.password?.message} />
                    {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                    <button className="btn btn-primary w-100" type="submit" disabled={isSubmitting}>הצטרפות</button>
                </form>
            )}
            <p className="auth-switch">כבר יש לך חשבון? <Link to="/login">להתחברות</Link></p>
        </div>
    );
}
