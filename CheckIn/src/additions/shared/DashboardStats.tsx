// תוספת של Claude: הכרטיסים שבראש לוח הצוות ולוח הארגון
import type { AttendanceStats, HoursStats, PendingRequests } from '../api/types';
import { formatMoney } from './format';
import StatCard from './StatCard';

export default function DashboardStats({ attendance, hours, pending, payrollTotal, memberCount }: {
    attendance: AttendanceStats;
    hours: HoursStats;
    pending: PendingRequests;
    payrollTotal: number;
    memberCount: number;
}) {
    const pendingTotal = pending.corrections + pending.sickNotes + pending.leaveRequests;
    return (
        <div className="stat-grid">
            <StatCard label="אחוז נוכחות" value={attendance.rate === null ? '-' : `${attendance.rate}%`}
                note={`${attendance.missingDays} ימים חסרים · ${attendance.excusedDays} ימי היעדרות מאושרת`}
                warning={attendance.rate !== null && attendance.rate < 90} />
            <StatCard label="שכחו לדווח יציאה" value={attendance.missingExitDays} warning={attendance.missingExitDays > 0} />
            <StatCard label="שעות עבודה" value={hours.total} note={`מתוכן ${hours.overtime} שעות נוספות`} />
            <StatCard label="עבודה מהבית" value={hours.homeShare === null ? '-' : `${hours.homeShare}%`} note="מכלל השעות" />
            <StatCard label="בקשות ממתינות" value={pendingTotal}
                note={`תיקונים ${pending.corrections} · מחלה ${pending.sickNotes} · היעדרות ${pending.leaveRequests}`}
                warning={pendingTotal > 0} />
            <StatCard label="עלות שכר החודש" value={formatMoney(payrollTotal)} note={`${memberCount} אנשים`} />
        </div>
    );
}
