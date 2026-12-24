// תוספת של Claude: שכר הצוות — פירוט לפי החוק, נעילת חודש וייצוא לתוכנת השכר
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { exportTeamPayroll, getTeamPayroll, lockTeamMonth } from '../api/payrollApi';
import { currentMonth, formatMoney } from '../shared/format';
import MonthSwitcher from '../shared/MonthSwitcher';
import PayrollActions from '../shared/PayrollActions';

export default function TeamPayrollPage() {
    const [month, setMonth] = useState(currentMonth);
    const queryClient = useQueryClient();
    const { data, isLoading, error } = useQuery({ queryKey: ['teamPayroll', month], queryFn: () => getTeamPayroll(month) });

    return (
        <div className="page">
            <h1 className="page-title">שכר הצוות</h1>
            <MonthSwitcher month={month} onChange={setMonth} />
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת השכר</p>}
            {data && (
                <>
                    {data.isLocked && <p className="badge-soft mb-3">החודש נעול — הסכומים סופיים</p>}
                    {data.membersMissingSalary > 0 && (
                        <p className="alert alert-warning py-2">
                            {data.membersMissingSalary === 1 ? 'לאדם אחד' : `ל־${data.membersMissingSalary} אנשים`} בצוות עוד לא נקבע שכר שעתי (בעמוד "ניהול עובדים")
                        </p>
                    )}
                    <PayrollActions
                        isLocked={data.isLocked}
                        canLock={month < currentMonth()}
                        lockLabel="נעילת החודש"
                        onLock={async () => {
                            await lockTeamMonth(month);
                            await queryClient.invalidateQueries({ queryKey: ['teamPayroll', month] });
                        }}
                        onExport={(format) => exportTeamPayroll(month, format)}
                    />
                    <div className="table-responsive">
                        <table className="table align-middle data-table">
                            <thead>
                                <tr>
                                    <th>שם</th><th>שעות רגילות</th><th>נוספות 125%</th><th>נוספות 150%</th><th>שבת וחג</th>
                                    <th>חופשה</th><th>מחלה</th><th>מילואים</th><th>חל"ת</th><th>בונוס</th><th>סה"כ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.members.map((m) => (
                                    <tr key={m.user.id}>
                                        <td>{m.user.name}{m.role === 'TEAM_LEADER' && <small className="d-block text-muted">ראש הצוות</small>}</td>
                                        <td>{m.regularHours}</td>
                                        <td>{m.overtime125Hours}</td>
                                        <td>{m.overtime150Hours}</td>
                                        <td>{m.restDayHours}</td>
                                        <td>{m.absences.vacationDays}</td>
                                        <td>{m.absences.sickDays}</td>
                                        <td>{m.absences.reserveDutyDays}</td>
                                        <td>{m.absences.unpaidLeaveDays}</td>
                                        <td>{formatMoney(m.bonus)}</td>
                                        <td className="fw-bold">{m.salaryMissing ? 'חסר שכר שעתי' : formatMoney(m.total)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="fw-bold"><td colSpan={10}>סה"כ לצוות</td><td>{formatMoney(data.teamTotal)}</td></tr>
                            </tfoot>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
