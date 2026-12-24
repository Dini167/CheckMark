// תוספת של Claude: החלפת סיסמה. אחרי ההחלפה כל החיבורים האחרים מתנתקים, וכאן מקבלים חיבור חדש.
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import MyInput from '../../components/common/MyInput';
import { useAuth } from '../../hooks/useAuth';
import { changePassword } from '../api/accountApi';
import { errorMessage } from '../shared/format';
import { passwordRules } from './passwordRules';

interface PasswordForm {
    currentPassword: string;
    newPassword: string;
    confirm: string;
}

export default function ChangePasswordForm() {
    const { login } = useAuth();
    const [done, setDone] = useState(false);
    const { register, handleSubmit, reset, control, setError, formState: { errors, isSubmitting } } = useForm<PasswordForm>();
    const newPassword = useWatch({ control, name: 'newPassword' });

    async function submit(values: PasswordForm) {
        setDone(false);
        try {
            login(await changePassword(values.currentPassword, values.newPassword));
            reset();
            setDone(true);
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    return (
        <form className="panel" onSubmit={handleSubmit(submit)} noValidate>
            <h2 className="section-title">החלפת סיסמה</h2>
            <MyInput label="הסיסמה הנוכחית" type="password" autoComplete="current-password" {...register('currentPassword', { required: 'יש להזין את הסיסמה הנוכחית' })} error={errors.currentPassword?.message} />
            <MyInput label="סיסמה חדשה" type="password" autoComplete="new-password" {...register('newPassword', passwordRules)} error={errors.newPassword?.message} />
            <MyInput label="הסיסמה החדשה שוב" type="password" autoComplete="new-password"
                {...register('confirm', { validate: (value) => value === newPassword || 'הסיסמאות לא זהות' })} error={errors.confirm?.message} />
            {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
            {done && <p className="alert alert-success py-2" role="status">הסיסמה הוחלפה. חיבורים במכשירים אחרים נותקו.</p>}
            <button className="btn btn-primary" type="submit" disabled={isSubmitting}>החלפה</button>
        </form>
    );
}
