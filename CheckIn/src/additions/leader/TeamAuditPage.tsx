// תוספת של Claude
import { getTeamAudit } from '../api/organizationApi';
import AuditLog from '../shared/AuditLog';

export default function TeamAuditPage() {
    return (
        <div className="page">
            <h1 className="page-title">יומן שינויים בצוות</h1>
            <AuditLog queryKey="teamAudit" fetchPage={getTeamAudit} />
        </div>
    );
}
