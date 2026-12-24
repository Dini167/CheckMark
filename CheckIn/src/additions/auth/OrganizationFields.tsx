// תוספת של Claude: שדות לפתיחת ארגון חדש בהרשמה. ראשי צוותים מצטרפים אחר כך בהזמנה של מנהל הארגון.
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import MyInput from '../../components/common/MyInput';
import type { RegisterFormValues } from '../../types/register';
import { WORK_WEEK_LABELS } from '../shared/labels';

export default function OrganizationFields({ register, errors }: { register: UseFormRegister<RegisterFormValues>; errors: FieldErrors<RegisterFormValues> }) {
    return (
        <div>
            <MyInput label="שם הארגון" type="text" placeholder="יש להזין את שם החברה או הארגון"
                {...register('organizationName', { required: 'יש להזין שם ארגון', minLength: { value: 2, message: 'שם קצר מדי' }, maxLength: { value: 80, message: 'עד 80 תווים' } })}
                error={errors.organizationName?.message} />
            <div className="mb-3">
                <label className="form-label" htmlFor="register-work-week">שבוע העבודה (לחישוב שעות נוספות)</label>
                <select id="register-work-week" className="form-select" {...register('workWeek')}>
                    {Object.entries(WORK_WEEK_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </div>
            <p className="text-muted small">אחרי ההרשמה אפשר להזמין ראשי צוותים, והם יקבלו קוד הצטרפות לעובדים שלהם.</p>
        </div>
    );
}
