// תוספת של Claude: היעדרויות — חופשה, מילואים וחל"ת
import api from '../../api/axiosInstance';
import type { LeaveRequest, LeaveType, ReviewStatus, VacationBalance } from './types';

export async function getMyLeave(year?: number): Promise<{ balance: VacationBalance; requests: LeaveRequest[] }> {
    const response = await api.get('/leave/mine', { params: { year } });
    return response.data;
}

export async function requestLeave(data: { type: LeaveType; fromDate: string; toDate: string; note?: string }): Promise<LeaveRequest> {
    const response = await api.post('/leave', data);
    return response.data;
}

export async function cancelLeave(id: number): Promise<void> {
    await api.delete(`/leave/${id}`);
}

export async function getTeamLeave(status?: ReviewStatus): Promise<(LeaveRequest & { balance: VacationBalance })[]> {
    const response = await api.get('/leave/team', { params: { status } });
    return response.data;
}

export async function reviewLeave(id: number, decision: 'APPROVED' | 'REJECTED'): Promise<void> {
    await api.patch(`/leave/${id}/review`, { decision });
}

export async function setVacationEntitlement(userId: number, days: number | null): Promise<VacationBalance> {
    const response = await api.patch(`/leave/entitlement/${userId}`, { days });
    return response.data;
}
