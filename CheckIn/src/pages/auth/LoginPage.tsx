import LoginForm from '../../components/auth/LoginForm';
import { Link } from 'react-router';
import SsoLogin from '../../additions/auth/SsoLogin'; // תוספת של Claude
export default function LoginPage() {
    return (
        <div className="auth-card">
            <h1 className="auth-title">התחברות</h1>
            <LoginForm />
            <p className="auth-switch mt-2 mb-0"><Link to="/forgot-password">שכחתי סיסמה</Link></p> {/* תוספת של Claude */}
            <SsoLogin /> {/* תוספת של Claude: מוצג רק אם הוגדר בשרת */}
            <p className="auth-switch">אין לך חשבון? <Link to="/register">להרשמה</Link></p>
        </div>
    );
}


