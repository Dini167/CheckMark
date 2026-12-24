import LiveClock from '../../components/attendance/LiveClock';
import MyAttendance from '../../components/attendance/MyAttendance';
import LeaderHomeSummary from '../../additions/leader/LeaderHomeSummary'; // תוספת של Claude

export default function TeamLeaderHomePage() {
    return (
        <div className="page">
            <h1 className="page-title">דף הבית - ראש צוות</h1>
            <LiveClock></LiveClock>
            <LeaderHomeSummary /> {/* תוספת של Claude: מה מחכה לאישור */}
            <MyAttendance />
        </div>
    );
}





