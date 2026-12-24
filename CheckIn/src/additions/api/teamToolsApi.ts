// תוספת של Claude: יכולות שהיו בשרת ולא הוצגו באתר — משימות, הודעות לצוות וימים שאינם ימי עבודה
import api from '../../api/axiosInstance';
import type { Announcement, NonWorkingDay, NonWorkingDayType, Task, TaskPlan, TaskPriority, TaskStatus } from './types';

export async function getTasks(date: string): Promise<Task[]> {
    const response = await api.get('/tasks', { params: { date } });
    return response.data;
}

export async function getTaskPlan(date: string): Promise<TaskPlan> {
    const response = await api.get('/tasks/plan', { params: { date } });
    return response.data;
}

export async function createTask(data: { title: string; estimatedMinutes: number; priority: TaskPriority; taskDate: string }): Promise<Task> {
    const response = await api.post('/tasks', data);
    return response.data;
}

export async function updateTask(id: number, data: Partial<{ title: string; estimatedMinutes: number; priority: TaskPriority; status: TaskStatus }>): Promise<Task> {
    const response = await api.patch(`/tasks/${id}`, data);
    return response.data;
}

export async function deleteTask(id: number): Promise<void> {
    await api.delete(`/tasks/${id}`);
}

export async function carryOverTask(id: number): Promise<Task> {
    const response = await api.post(`/tasks/${id}/carry-over`);
    return response.data;
}

export async function getAnnouncements(all = false): Promise<Announcement[]> {
    const response = await api.get('/announcements', { params: all ? { all: true } : {} });
    return response.data;
}

export async function createAnnouncement(data: { title: string; content: string; expiresAt?: string }): Promise<Announcement> {
    const response = await api.post('/announcements', data);
    return response.data;
}

export async function deleteAnnouncement(id: number): Promise<void> {
    await api.delete(`/announcements/${id}`);
}

export async function getNonWorkingDays(month: string): Promise<NonWorkingDay[]> {
    const response = await api.get('/non-working-days', { params: { month } });
    return response.data;
}

export async function createNonWorkingDays(data: { fromDate: string; toDate?: string; type: NonWorkingDayType; note?: string }): Promise<NonWorkingDay[]> {
    const response = await api.post('/non-working-days', data);
    return response.data;
}

export async function deleteNonWorkingDay(id: number): Promise<void> {
    await api.delete(`/non-working-days/${id}`);
}
