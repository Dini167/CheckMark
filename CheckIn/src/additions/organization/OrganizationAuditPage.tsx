// תוספת של Claude
import { getOrganizationAudit } from '../api/organizationApi';
import AuditLog from '../shared/AuditLog';

export default function OrganizationAuditPage() {
    return (
        <div className="page">
            <h1 className="page-title">יומן שינויים בארגון</h1>
            <AuditLog queryKey="organizationAudit" fetchPage={getOrganizationAudit} />
        </div>
    );
}
