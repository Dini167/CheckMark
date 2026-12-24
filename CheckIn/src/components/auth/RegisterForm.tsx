import { useForm } from "react-hook-form";
import UserFields from './UserFields';
import OrganizationFields from '../../additions/auth/OrganizationFields'; // תוספת של Claude
import type { RegisterFormValues } from '../../types/register';
import EmployeeFields from "./EmployeeFields";
import { registerUser } from '../../api/authApi';
import { ApiError } from '../../api/ApiError';
import { useNavigate } from 'react-router';
import { useAuth } from '../../hooks/useAuth';
import { getHomePath } from "../../utils/getHomePath";


export default function RegisterForm() {
    const navigate = useNavigate();
    const { login } = useAuth();
    const { setError, register, handleSubmit, watch, formState: { errors, isSubmitting } }
        = useForm<RegisterFormValues>({
            shouldUnregister: true, defaultValues:
                { name: "", email: "", password: "", role: "", joinCode: "", organizationName: "", workWeek: "PRIVATE_5" }
        });
    const selectedRole = watch("role");
    async function submitRegister(data: RegisterFormValues) {
        try {
            const res = await registerUser(data);
            login(res);
            const defaultPath = getHomePath(res.user, res.token);
            navigate(defaultPath);
        } catch (error) {
            if (error instanceof ApiError) {
                error.details?.forEach((detail) => {
                    setError(detail.field as keyof RegisterFormValues,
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
        <form onSubmit={handleSubmit((data) => submitRegister(data))}>
            {/* תוספת של Claude: תווית לשדה (נגישות), ו"פתיחת ארגון" במקום "ראש צוות" */}
            <label className="form-label" htmlFor="register-role">איך מצטרפים?</label>
            <select id="register-role" className="form-select mb-1" aria-invalid={Boolean(errors.role)} {...register("role", { required: "יש לבחור תפקיד" })}>
                <option value="">בחר תפקיד</option>
                <option value="EMPLOYEE">עובד (עם קוד הצטרפות מראש הצוות)</option>
                <option value="ORG_ADMIN">פתיחת ארגון חדש</option>
            </select>
            {errors.role && <span className="invalid-feedback d-block">{errors.role?.message}</span>}
            <p className="text-muted small mb-3">ראש צוות מצטרף מקישור ההזמנה שקיבל במייל.</p>
            <UserFields register={register} errors={errors} />
            {selectedRole === "ORG_ADMIN" && <OrganizationFields register={register} errors={errors} />}
            {selectedRole === "EMPLOYEE" && <EmployeeFields register={register} errors={errors} />}
            {errors.root && <span className="alert alert-danger d-block py-2">{errors.root.message}</span>}
            <button className="btn btn-primary w-100" type="submit" disabled={isSubmitting}>{isSubmitting ? "נרשם..." : "הרשמה"}</button>
        </form>
    )
}

