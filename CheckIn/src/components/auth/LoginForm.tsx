import { useForm } from "react-hook-form";
import type { LoginFormValues } from '../../types/login';
import MyInput from '../common/MyInput';
import { loginUser } from '../../api/authApi';
import { ApiError } from '../../api/ApiError';
import { useNavigate } from 'react-router';
import { getHomePath } from '../../utils/getHomePath';
import { useAuth } from '../../hooks/useAuth';
import { useState } from 'react'; // תוספת של Claude


export default function LoginForm() {
    const navigate = useNavigate();
    const { login } = useAuth();
    const { setError, register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormValues>();
    const [needsCode, setNeedsCode] = useState(false); // תוספת של Claude: מנהל שהפעיל אימות דו־שלבי
    async function submitLogin(data: LoginFormValues) {
        try {
            const res = await loginUser(data);
            login(res);
            const defaultPath = getHomePath(res.user, res.token);
            navigate(defaultPath);
        } catch (error) {
            if (error instanceof ApiError && error.code === "TWO_FACTOR_REQUIRED") { // תוספת של Claude
                setNeedsCode(true);
                return;
            }
            if (error instanceof ApiError) {
                error.details?.forEach((detail) => {
                    setError(detail.field as keyof LoginFormValues,
                        { type: "server", message: detail.message });
                });
                setError("root", { type: "server", message: error.message });
            }
            else {
                setError("root", { type: "server", message: "אירעה תקלה. יש לנסות שוב." });
            }
        }
    }
    return (
        <form onSubmit={handleSubmit((data) => submitLogin(data))}>
            <MyInput label='אימייל' type='email' placeholder='יש להזין אימייל' {...register('email', { required: 'יש להזין אימייל', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'כתובת אימייל לא תקינה' } })} error={errors.email?.message}></MyInput>
            <MyInput label='סיסמה' type='password' placeholder='יש להזין סיסמה' {...register('password', { required: 'יש להזין סיסמה' })} error={errors.password?.message}></MyInput>
            {/* תוספת של Claude: קוד מאפליקציית האימות, רק כשהשרת מבקש אותו */}
            {needsCode && <MyInput label='קוד מאפליקציית האימות' inputMode='numeric' autoComplete='one-time-code' maxLength={6} dir='ltr' autoFocus
                {...register('code', { required: 'יש להזין את הקוד', pattern: { value: /^\d{6}$/, message: 'הקוד הוא 6 ספרות' } })} error={errors.code?.message}></MyInput>}
            {errors.root && <span className="alert alert-danger d-block py-2">{errors.root.message}</span>}
            <button className="btn btn-primary w-100" type="submit" disabled={isSubmitting}>{isSubmitting ? "מתחבר..." : "התחברות"}</button>
            {isSubmitting && <p className="loading mt-3">השרת מתעורר, זה עלול לקחת עד דקה. אין צורך ללחוץ שוב.</p>}
        </form>
    );
}

