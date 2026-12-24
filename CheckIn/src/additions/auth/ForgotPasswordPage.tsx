// תוספת של Claude: שכחתי סיסמה — קישור לאיפוס נשלח במייל
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import MyInput from '../../components/common/MyInput';
import { forgotPassword } from '../api/accountApi';
import { errorMessage } from '../shared/format';

export default function ForgotPasswordPage() {
    const [sent, setSent] = useState(false);
    const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<{ email: string }>();

    async function submit({ email }: { email: string }) {
        try {
            await forgotPassword(email);
            setSent(true);
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    return (
        <div className="auth-card">
            <h1 className="auth-title">שכחתי סיסמה</h1>
            {sent ? (
                <p className="alert alert-success" role="status">אם הכתובת רשומה באתר, נשלח אליה קישור לבחירת סיסמה חדשה. הקישור תקף לשעה.</p>
            ) : (
                <form onSubmit={handleSubmit(submit)} noValidate>
                    <MyInput label="אימייל" type="email" dir="ltr" autoComplete="email"
                        {...register('email', { required: 'יש להזין אימייל', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'כתובת אימייל לא תקינה' } })}
                        error={errors.email?.message} />
                    {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                    <button className="btn btn-primary w-100" type="submit" disabled={isSubmitting}>שליחת קישור</button>
                </form>
            )}
            <p className="auth-switch"><Link to="/login">חזרה להתחברות</Link></p>
        </div>
    );
}
