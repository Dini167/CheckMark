
import type { SickNoteAiCheck } from "../additions/leader/SickNoteCheck"; // תוספת של Claude
export interface SickNote {
    id: number;
    user: { id: number; name: string };
    fromDate: string;
    toDate: string;
    days: number;
    note: string | null;
    fileName: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    aiCheck?: SickNoteAiCheck | null; // תוספת של Claude: הבדיקה האוטומטית (רק ברשימה של ראש הצוות)
}
