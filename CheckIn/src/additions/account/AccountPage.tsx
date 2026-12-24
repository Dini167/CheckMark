// תוספת של Claude: החשבון שלי — סיסמה, אימות דו־שלבי, חשבונות מקושרים והתראות
import { useAuth } from '../../hooks/useAuth';
import ChangePasswordForm from './ChangePasswordForm';
import LinkedAccounts from './LinkedAccounts';
import PushToggle from './PushToggle';
import TwoFactorSettings from './TwoFactorSettings';

export default function AccountPage() {
    const { user } = useAuth();
    if (!user) return null;
    const isManager = user.role === 'TEAM_LEADER' || user.role === 'ORG_ADMIN';
    return (
        <div className="page">
            <h1 className="page-title">החשבון שלי</h1>
            <p className="text-muted">{user.name} · <span dir="ltr">{user.email}</span>{user.organization && ` · ${user.organization.name}`}</p>
            <PushToggle role={user.role} />
            <ChangePasswordForm />
            {isManager && <TwoFactorSettings />}
            <LinkedAccounts />
        </div>
    );
}
