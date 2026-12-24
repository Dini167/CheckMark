// תוספת של Claude: מעבר בין חודשים, באותו עיצוב של "הנוכחות שלי".
import { monthLabel, shiftMonth } from './format';

export default function MonthSwitcher({ month, onChange }: { month: string; onChange: (month: string) => void }) {
    return (
        <div className="d-flex align-items-center flex-wrap gap-2 mb-3">
            <button className="btn btn-outline-primary btn-sm" type="button" onClick={() => onChange(shiftMonth(month, -1))}>
                לחודש הקודם
            </button>
            <strong className="px-2" aria-live="polite">{monthLabel(month)}</strong>
            <button className="btn btn-outline-primary btn-sm" type="button" onClick={() => onChange(shiftMonth(month, 1))}>
                לחודש הבא
            </button>
        </div>
    );
}
