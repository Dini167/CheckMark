import type { CalendarDay } from "../../types/attendance";
import { formatMinutes } from "../../utils/formatMinutes";
import { useState } from "react";
import CorrectionForm from "./CorrectionForm";
import SickNoteForm from "./SickNoteForm";
import RejectedRequestNote from "../../additions/attendance/RejectedRequestNote"; // תוספת של Claude

const weekDays = [
    "ראשון",
    "שני",
    "שלישי",
    "רביעי",
    "חמישי",
    "שישי",
    "שבת"
];
const statusLabels: Record<CalendarDay["status"], string> = {
    "WORKED": "נוכח",
    "IN_PROGRESS": "בתהליך",
    "MISSING": "נעדר",
    "MISSING_EXIT": "יציאה חסרה",
    "SICK": "חולה",
    "LEAVE": "בהיעדרות מאושרת", // תוספת של Claude
    "NON_WORKING": "לא עובד",
    "WEEKEND": "סוף שבוע",
    "NOT_STARTED": "לא התחיל",
    "FUTURE": "עתידי",
    "BEFORE_JOIN": "לפני הצטרפות"
};
export default function MyAttendanceTable({ days, onCorrected }: { days: CalendarDay[]; onCorrected: () => void }) {
    const [selectedDay, setSelectedDay] = useState<string | null>(null);
    const [formType, setFormType] = useState<"correction" | "sick">("correction");
    const thisDay = days.find(day => day.date === selectedDay);
    return (<>
        {thisDay && <>
            {formType === "correction"
                ? <CorrectionForm key={thisDay.date} day={thisDay} onSuccess={() => { onCorrected(); }} />
                : <SickNoteForm key={thisDay.date} day={thisDay} onSuccess={() => { onCorrected(); }} />}
            <button className="btn btn-light modal-close" onClick={() => setSelectedDay(null)}>סגור</button>
        </>}
        <table className="table table-hover align-middle data-table">
            <thead>
                <tr>
                    <th>תאריך</th>
                    <th>יום</th>
                    <th>כניסה</th>
                    <th>יציאה</th>
                    <th>סך כל שעות העבודה</th>
                    <th>סטטוס</th>
                    <th>תיקון</th>
                </tr>
            </thead>
            <tbody>
                {days.map((day) => (
                    <tr key={day.date} style={{ backgroundColor: day.isGap ? '#ffe5e5' : undefined }}>
                        <td>{day.date}</td>
                        <td>{weekDays[day.dayOfWeek] /* תוספת של Claude: היום מהשרת, כדי שאזור זמן אחר לא יזיז אותו */}</td>
                        <td>{day.sessions[0]?.clockInTime ?? "-"}</td>
                        <td>{day.sessions[day.sessions.length - 1]?.clockOutTime ?? "-"}</td>
                        <td>{formatMinutes(day.workedMinutes)}</td>
                        <td>{statusLabels[day.status]}<RejectedRequestNote day={day} /></td>
                        <td>
                            {day.isGap && (
                                <button className="btn btn-sm btn-outline-danger row-action" onClick={() => { setSelectedDay(day.date); setFormType("correction"); }}>תיקון</button>
                            )}
                            {day.status === "MISSING" && (
                                <button className="btn btn-sm btn-outline-primary row-action" onClick={() => { setSelectedDay(day.date); setFormType("sick"); }}>אישור מחלה</button>
                            )}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </>);
}
