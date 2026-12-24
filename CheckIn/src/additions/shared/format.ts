// תוספת של Claude: עזרים קטנים להצגת חודשים, כסף ושגיאות.
import { ApiError } from '../../api/ApiError';

/** "2026-12" for the current month, by the browser's clock. */
export function currentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Moves a "YYYY-MM" key by whole months. Works on numbers only, so time zones cannot shift it. */
export function shiftMonth(monthKey: string, delta: number): string {
    const [year, month] = monthKey.split('-').map(Number);
    const index = year * 12 + (month - 1) + delta;
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

export function monthLabel(monthKey: string): string {
    const [year, month] = monthKey.split('-').map(Number);
    return `${HEBREW_MONTHS[month - 1]} ${year}`;
}

/** "24/12/2026" from "2026-12-24". */
export function dateLabel(dateKey: string): string {
    const [year, month, day] = dateKey.slice(0, 10).split('-');
    return `${day}/${month}/${year}`;
}

export function dateTimeLabel(iso: string): string {
    return new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
}

const money = new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS', maximumFractionDigits: 2 });

export function formatMoney(value: number | null | undefined): string {
    return value === null || value === undefined ? '-' : money.format(value);
}

/** The server's Hebrew message when there is one, otherwise a general one. */
export function errorMessage(error: unknown, fallback = 'אירעה תקלה. יש לנסות שוב.'): string {
    return error instanceof ApiError ? error.message : fallback;
}
