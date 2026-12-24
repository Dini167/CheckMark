// תוספת של Claude: שכר כל הצוותים, נעילה של כולם בבת אחת, וקובץ אחד לתוכנת השכר
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { exportOrganizationPayroll, getOrganizationPayroll, lockOrganizationMonth } from '../api/organizationApi';
import { currentMonth, formatMoney } from '../shared/format';
import MonthSwitcher from '../shared/MonthSwitcher';
import PayrollActions from '../shared/PayrollActions';

export default function OrganizationPayrollPage() {
    const [month, setMonth] = useState(currentMonth);
    const queryClient = useQueryClient();
    const { data, isLoading, error } = useQuery({ queryKey: ['organizationPayroll', month], queryFn: () => getOrganizationPayroll(month) });

    return (
        <div className="page">
            <h1 className="page-title">שכר הארגון</h1>
            <MonthSwitcher month={month} onChange={setMonth} />
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת השכר</p>}
            {data && (
                <>
                    <PayrollActions
                        isLocked={data.allLocked && data.teams.length > 0}
                        canLock={month < currentMonth() && data.teams.length > 0}
                        lockLabel="נעילת החודש בכל הצוותים"
                        onLock={async () => {
                            await lockOrganizationMonth(month);
                            await queryClient.invalidateQueries({ queryKey: ['organizationPayroll', month] });
                        }}
                        onExport={(format) => exportOrganizationPayroll(month, format)}
                    />
                    <table className="table align-middle data-table">
                        <thead><tr><th>צוות</th><th>ראש הצוות</th><th>אנשים</th><th>חסר שכר שעתי</th><th>נעול</th><th>עלות</th></tr></thead>
                        <tbody>
                            {data.teams.map((row) => (
                                <tr key={row.team.id}>
                                    <td>{row.team.name}</td>
                                    <td>{row.leader.name}</td>
                                    <td>{row.memberCount}</td>
                                    <td>{row.membersMissingSalary || '-'}</td>
                                    <td>{row.isLocked ? 'כן' : 'לא'}</td>
                                    <td>{formatMoney(row.teamTotal)}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="fw-bold"><td colSpan={5}>סה"כ לארגון</td><td>{formatMoney(data.organizationTotal)}</td></tr>
                        </tfoot>
                    </table>
                </>
            )}
        </div>
    );
}
