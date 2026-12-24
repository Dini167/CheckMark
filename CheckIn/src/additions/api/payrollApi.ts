// תוספת של Claude: שכר — פירוט לפי החוק, נעילת חודש וייצוא
import api from '../../api/axiosInstance';
import { downloadFile } from '../shared/download';
import type { MonthLock, PaySummary, TeamPayroll } from './types';

export async function getMyPay(month: string): Promise<PaySummary> {
    const response = await api.get('/salary/me', { params: { month } });
    return response.data;
}

export async function getTeamPayroll(month: string): Promise<TeamPayroll> {
    const response = await api.get('/salary/team', { params: { month } });
    return response.data;
}

export async function lockTeamMonth(month: string): Promise<TeamPayroll> {
    const response = await api.post('/salary/locks', { month });
    return response.data;
}

export async function getTeamLocks(): Promise<MonthLock[]> {
    const response = await api.get('/salary/locks');
    return response.data;
}

export function exportTeamPayroll(month: string, format: 'xlsx' | 'csv'): Promise<void> {
    return downloadFile(`/salary/export?month=${month}&format=${format}`, `payroll-${month}.${format}`);
}
