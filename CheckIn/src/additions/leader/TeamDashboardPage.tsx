// תוספת של Claude: לוח הצוות — תמונת מצב חודשית לראש הצוות
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getTeamDashboard } from '../api/dashboardApi';
import CostTrendChart from '../shared/CostTrendChart';
import DashboardStats from '../shared/DashboardStats';
import { currentMonth } from '../shared/format';
import MonthSwitcher from '../shared/MonthSwitcher';

export default function TeamDashboardPage() {
    const [month, setMonth] = useState(currentMonth);
    const { data, isLoading, error } = useQuery({ queryKey: ['teamDashboard', month], queryFn: () => getTeamDashboard(month) });

    return (
        <div className="page">
            <h1 className="page-title">לוח הצוות{data && ` — ${data.team.name}`}</h1>
            <MonthSwitcher month={month} onChange={setMonth} />
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת הנתונים</p>}
            {data && (
                <>
                    <DashboardStats {...data} />
                    <h2 className="section-title">עלות השכר בחצי השנה האחרונה</h2>
                    <CostTrendChart points={data.costTrend} />
                    <h2 className="section-title">לפי עובד</h2>
                    <table className="table align-middle data-table">
                        <thead><tr><th>שם</th><th>ימי נוכחות</th><th>ימים חסרים</th><th>שעות</th><th>שעות נוספות</th></tr></thead>
                        <tbody>
                            {data.members.map((member) => (
                                <tr key={member.user.id} style={{ backgroundColor: member.missingDays > 0 ? '#ffe5e5' : undefined }}>
                                    <td>{member.user.name}</td>
                                    <td>{member.presentDays}</td>
                                    <td>{member.missingDays}</td>
                                    <td>{member.hours}</td>
                                    <td>{member.overtimeHours}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </div>
    );
}
