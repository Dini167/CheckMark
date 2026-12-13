import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../api/axiosInstance';
import { getMyCorrections } from '../../api/correctionsApi';
import type { CalendarDay } from '../../types/attendance';
import type { SickNote } from '../../types/sickNote';
import './rejectedRequestNote.css';

type MySickNote = SickNote & { createdAt: string };

// The attendance calendar leaves rejected sick notes out, so they are read from the employee's own list.
async function getMySickNotes(): Promise<MySickNote[]> {
    const response = await axiosInstance.get<MySickNote[]>('/sick-notes/mine');
    return response.data;
}

/**
 * Under the status of a day that still has a gap: if the last request for it (a sick note or an hours
 * correction) was rejected and nothing new is waiting, the employee is told to talk to the team leader.
 */
export default function RejectedRequestNote({ day }: { day: CalendarDay }) {
    // the same query key as MyAttendancePage, so the corrections are fetched once and refreshed together
    const { data: myCorrections } = useQuery({ queryKey: ['myCorrections'], queryFn: getMyCorrections, retry: false });
    const { data: mySickNotes } = useQuery({ queryKey: ['mySickNotes'], queryFn: getMySickNotes, retry: false });
    if (!day.isGap) return null;

    const latestCorrection = myCorrections?.find((correction) => correction.workDate.startsWith(day.date)); // newest first
    const latestSickNote = mySickNotes
        ?.filter((note) => note.fromDate <= day.date && day.date <= note.toDate)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    // day.sickNote is refreshed with the calendar, so a note sent a moment ago counts as waiting at once
    const statuses = [day.sickNote?.status, latestSickNote?.status, latestCorrection?.status];
    if (statuses.includes('PENDING') || !statuses.includes('REJECTED')) return null;

    return <p className="rejected-note">הבקשה נדחתה, נא ליצור קשר ישיר עם ראש הצוות</p>;
}
