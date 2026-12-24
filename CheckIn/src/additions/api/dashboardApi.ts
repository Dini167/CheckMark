// תוספת של Claude: לוח המנהלים
import api from '../../api/axiosInstance';
import type { OrganizationDashboard, TeamDashboard } from './types';

export async function getTeamDashboard(month: string): Promise<TeamDashboard> {
    const response = await api.get('/dashboard/team', { params: { month } });
    return response.data;
}

export async function getOrganizationDashboard(month: string): Promise<OrganizationDashboard> {
    const response = await api.get('/dashboard/organization', { params: { month } });
    return response.data;
}
