// תוספת של Claude: לוח הארגון — כל הצוותים בתמונה אחת
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { getOrganizationDashboard } from '../api/dashboardApi';
import CostTrendChart from '../shared/CostTrendChart';
import DashboardStats from '../shared/DashboardStats';
import { currentMonth, formatMoney } from '../shared/format';
import MonthSwitcher from '../shared/MonthSwitcher';

export default function OrganizationDashboardPage() {
    const { user } = useAuth();
    const [month, setMonth] = useState(currentMonth);
    const { data, isLoading, error } = useQuery({ queryKey: ['organizationDashboard', month], queryFn: () => getOrganizationDashboard(month) });

    return (
        <div className="page">
            <h1 className="page-title">{user?.organization?.name ?? 'הארגון'}</h1>
            <MonthSwitcher month={month} onChange={setMonth} />
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת הנתונים</p>}
            {data && data.teams.length === 0 && (
                <p className="alert alert-warning py-2">עדיין אין צוותים. אפשר להזמין ראש צוות בעמוד "צוותים והזמנות".</p>
            )}
            {data && data.teams.length > 0 && (
                <>
                    <DashboardStats {...data} />
                    <h2 className="section-title">עלות השכר בחצי השנה האחרונה</h2>
                    <CostTrendChart points={data.costTrend} />
                    <h2 className="section-title">השוואה בין הצוותים</h2>
                    <table className="table align-middle data-table">
                        <thead>
                            <tr><th>צוות</th><th>ראש הצוות</th><th>אנשים</th><th>אחוז נוכחות</th><th>ימים חסרים</th><th>שעות נוספות</th><th>בקשות ממתינות</th><th>עלות שכר</th></tr>
                        </thead>
                        <tbody>
                            {data.teams.map((row) => (
                                <tr key={row.team.id}>
                                    <td>{row.team.name}</td>
                                    <td>{row.leader.name}</td>
                                    <td>{row.memberCount}</td>
                                    <td>{row.attendanceRate === null ? '-' : `${row.attendanceRate}%`}</td>
                                    <td>{row.missingDays}</td>
                                    <td>{row.overtimeHours}</td>
                                    <td>{row.pending}</td>
                                    <td>{formatMoney(row.payrollTotal)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </div>
    );
}
