// תוספת של Claude: מנהל הארגון — הגדרות, הזמנות, שכר כל הצוותים ויומן שינויים
import api from '../../api/axiosInstance';
import { downloadFile } from '../shared/download';
import type { AuditEntry, CreatedInvitation, Invitation, Organization, OrganizationPayroll, WorkWeek } from './types';

export async function getOrganization(): Promise<Organization> {
    const response = await api.get('/organization');
    return response.data;
}

export async function updateOrganization(data: Partial<{ name: string; workWeek: WorkWeek; shortDay: number; vacationDaysPerYear: number }>): Promise<Organization> {
    const response = await api.patch('/organization', data);
    return response.data;
}

export async function getInvitations(): Promise<Invitation[]> {
    const response = await api.get('/organization/invitations');
    return response.data;
}

export async function createInvitation(data: { email: string; role: 'TEAM_LEADER' | 'ORG_ADMIN'; teamName?: string; hourlyRate?: number }): Promise<CreatedInvitation> {
    const response = await api.post('/organization/invitations', data);
    return response.data;
}

export async function revokeInvitation(id: number): Promise<void> {
    await api.delete(`/organization/invitations/${id}`);
}

export async function getOrganizationPayroll(month: string): Promise<OrganizationPayroll> {
    const response = await api.get('/organization/payroll', { params: { month } });
    return response.data;
}

export async function lockOrganizationMonth(month: string): Promise<OrganizationPayroll> {
    const response = await api.post('/organization/payroll/lock', { month });
    return response.data;
}

export function exportOrganizationPayroll(month: string, format: 'xlsx' | 'csv'): Promise<void> {
    return downloadFile(`/organization/payroll/export?month=${month}&format=${format}`, `payroll-${month}.${format}`);
}

export async function getOrganizationAudit(before?: number): Promise<AuditEntry[]> {
    const response = await api.get('/organization/audit', { params: { before, limit: 50 } });
    return response.data;
}

export async function getTeamAudit(before?: number): Promise<AuditEntry[]> {
    const response = await api.get('/team/audit', { params: { before, limit: 50 } });
    return response.data;
}
