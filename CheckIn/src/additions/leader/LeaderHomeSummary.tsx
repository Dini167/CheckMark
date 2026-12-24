// תוספת של Claude: בדף הבית של ראש הצוות — כמה בקשות מחכות, עם קישור לכל סוג
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { getTeamDashboard } from '../api/dashboardApi';
import { currentMonth } from '../shared/format';

export default function LeaderHomeSummary() {
    const { data } = useQuery({ queryKey: ['teamDashboard', currentMonth()], queryFn: () => getTeamDashboard(currentMonth()) });
    if (!data) return null;
    const { corrections, sickNotes, leaveRequests } = data.pending;
    const items = [
        { count: corrections, label: 'בקשות לתיקון שעות', to: '/team-leader/correction-requests' },
        { count: sickNotes, label: 'אישורי מחלה', to: '/team-leader/sick-notes' },
        { count: leaveRequests, label: 'בקשות היעדרות', to: '/team-leader/leave-requests' },
    ].filter((item) => item.count > 0);
    if (items.length === 0) return <p className="badge-soft mb-3">אין בקשות שמחכות לאישור</p>;
    return (
        <div className="alert alert-warning py-2" role="status">
            מחכים לאישור שלך:{' '}
            {items.map((item, i) => (
                <span key={item.to}>{i > 0 && ' · '}<Link to={item.to}>{item.count} {item.label}</Link></span>
            ))}
        </div>
    );
}
