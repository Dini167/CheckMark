import { useAuth } from '../../hooks/useAuth';
import SalaryBreakdown from '../../additions/employee/SalaryBreakdown'; // תוספת של Claude

export default function MySalaryPage() {
    const {user} = useAuth();
    return (<div className="page">
        <h1 className="page-title">
            נתוני השכר שלי :
        </h1>
        {/* תוספת של Claude: פירוט לפי החוק (125%/150%, שבת וחג), ימי היעדרות ומעבר בין חודשים.
            מחליף את הרשימה הקודמת, שבה ההודעה "נתוני השכר עדיין לא זמינים" לא הופיעה אף פעם (?? על ערך בוליאני) */}
        <SalaryBreakdown showBonus={user?.role === "TEAM_LEADER"} />
    </div>);
}