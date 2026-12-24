// תוספת של Claude: בחירת סיסמה חדשה מהקישור שבמייל
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import MyInput from '../../components/common/MyInput';
import { resetPassword } from '../api/accountApi';
import { passwordRules } from '../account/passwordRules';
import { errorMessage } from '../shared/format';

interface ResetForm {
    password: string;
    confirm: string;
}

export default function ResetPasswordPage() {
    const { token = '' } = useParams();
    const [done, setDone] = useState(false);
    const { register, handleSubmit, control, setError, formState: { errors, isSubmitting } } = useForm<ResetForm>();
    const password = useWatch({ control, name: 'password' });

    async function submit(values: ResetForm) {
        try {
            await resetPassword(token, values.password);
            setDone(true);
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    return (
        <div className="auth-card">
            <h1 className="auth-title">סיסמה חדשה</h1>
            {done ? (
                <p className="alert alert-success" role="status">הסיסמה נשמרה. אפשר <Link to="/login">להתחבר</Link>.</p>
            ) : (
                <form onSubmit={handleSubmit(submit)} noValidate>
                    <MyInput label="סיסמה חדשה" type="password" autoComplete="new-password" {...register('password', passwordRules)} error={errors.password?.message} />
                    <MyInput label="הסיסמה שוב" type="password" autoComplete="new-password"
                        {...register('confirm', { validate: (value) => value === password || 'הסיסמאות לא זהות' })} error={errors.confirm?.message} />
                    {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                    <button className="btn btn-primary w-100" type="submit" disabled={isSubmitting}>שמירה</button>
                </form>
            )}
        </div>
    );
}
