// תוספת של Claude: אותם כללי סיסמה כמו בהרשמה (UserFields), במקום אחד לטפסים החדשים

export const passwordRules = {
    required: 'יש להזין סיסמה',
    minLength: { value: 8, message: 'סיסמה חייבת להכיל לפחות 8 תווים' },
    maxLength: { value: 72, message: 'סיסמה יכולה להכיל עד 72 תווים' },
    validate: (value: string) => {
        if (!/[A-Za-z]/.test(value)) return 'סיסמה חייבת להכיל לפחות אות אחת באנגלית';
        if (!/\d/.test(value)) return 'סיסמה חייבת להכיל לפחות ספרה אחת';
        return true;
    },
};
