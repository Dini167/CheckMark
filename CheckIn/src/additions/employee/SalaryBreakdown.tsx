// תוספת של Claude: פירוט השכר לפי חוק שעות עבודה ומנוחה, ימי היעדרות, ומעבר בין חודשים
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getMyPay } from '../api/payrollApi';
import { currentMonth, formatMoney } from '../shared/format';
import MonthSwitcher from '../shared/MonthSwitcher';

export default function SalaryBreakdown({ showBonus }: { showBonus: boolean }) {
    const [month, setMonth] = useState(currentMonth);
    const { data, isLoading, error } = useQuery({ queryKey: ['myPay', month], queryFn: () => getMyPay(month) });

    return (
        <>
            <MonthSwitcher month={month} onChange={setMonth} />
            {isLoading && <p className="loading">טוען נתוני שכר...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת נתוני השכר</p>}
            {data && (
                <>
                    {data.isLocked && <p className="badge-soft mb-3">החודש נעול — הסכום סופי</p>}
                    {data.salaryMissing && <p className="alert alert-warning py-2">נתוני השכר עדיין לא זמינים: ראש הצוות עוד לא קבע שכר שעתי</p>}
                    <table className="table align-middle data-table" style={{ maxWidth: 620 }}>
                        <caption className="visually-hidden">פירוט השכר לחודש</caption>
                        <tbody>
                            <tr><th scope="row">שכר שעתי</th><td>{formatMoney(data.salary)}</td></tr>
                            <tr><th scope="row">ימי עבודה</th><td>{data.workedDays}</td></tr>
                            <tr><th scope="row">שעות רגילות</th><td>{data.regularHours}</td></tr>
                            <tr><th scope="row">שעות נוספות 125%</th><td>{data.overtime125Hours}</td></tr>
                            <tr><th scope="row">שעות נוספות 150%</th><td>{data.overtime150Hours}</td></tr>
                            <tr><th scope="row">שעות בשבת ובחג (150%)</th><td>{data.restDayHours}</td></tr>
                            <tr><th scope="row">שכר בסיס</th><td>{formatMoney(data.basePay)}</td></tr>
                            <tr><th scope="row">תשלום שעות נוספות</th><td>{formatMoney(data.overtimePay)}</td></tr>
                            <tr><th scope="row">תשלום שבת וחג</th><td>{formatMoney(data.restDayPay)}</td></tr>
                            {showBonus && <tr><th scope="row">בונוס ראש צוות</th><td>{formatMoney(data.bonus)}</td></tr>}
                            <tr className="fw-bold"><th scope="row">סה"כ</th><td>{formatMoney(data.total)}</td></tr>
                        </tbody>
                    </table>
                    <h2 className="section-title">ימי היעדרות מאושרים בחודש</h2>
                    <div className="stat-grid">
                        <div className="stat-card"><p className="stat-label">חופשה</p><p className="stat-value">{data.absences.vacationDays}</p></div>
                        <div className="stat-card"><p className="stat-label">מילואים</p><p className="stat-value">{data.absences.reserveDutyDays}</p></div>
                        <div className="stat-card"><p className="stat-label">חופשה ללא תשלום</p><p className="stat-value">{data.absences.unpaidLeaveDays}</p></div>
                        <div className="stat-card"><p className="stat-label">מחלה</p><p className="stat-value">{data.absences.sickDays}</p></div>
                    </div>
                    <p className="text-muted small">
                        החישוב לפי חוק שעות עבודה ומנוחה: שעתיים נוספות ראשונות ביום ב־125%, ומעבר להן 150%. עבודה בשבת ובחג ב־150%.
                        תשלום ימי חופשה, מחלה ומילואים נעשה בתוכנת השכר, לפי הימים שמופיעים כאן.
                    </p>
                </>
            )}
        </>
    );
}
