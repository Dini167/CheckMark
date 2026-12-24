// תוספת של Claude: שמות בעברית לערכים שהשרת מחזיר
import type { LeaveType, NonWorkingDayType, ReviewStatus, TaskPriority, TaskStatus, WorkWeek } from '../api/types';

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
    VACATION: 'חופשה',
    RESERVE_DUTY: 'מילואים',
    UNPAID: 'חופשה ללא תשלום',
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
    PENDING: 'ממתין לאישור',
    APPROVED: 'אושר',
    REJECTED: 'נדחה',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { TODO: 'לביצוע', IN_PROGRESS: 'בביצוע', DONE: 'הושלמה' };
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = { HIGH: 'גבוהה', MEDIUM: 'בינונית', LOW: 'נמוכה' };

export const DAY_TYPE_LABELS: Record<NonWorkingDayType, string> = {
    HOLIDAY: 'חג',
    VACATION: 'חופשה מרוכזת',
    STUDY_DAY: 'יום עיון',
};

export const WORK_WEEK_LABELS: Record<WorkWeek, string> = {
    PRIVATE_5: 'מגזר פרטי — 5 ימים (8.6 שעות, יום מקוצר 7.6)',
    PUBLIC_5: 'מגזר ציבורי — 5 ימים (8 שעות)',
};

export const WEEKDAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
