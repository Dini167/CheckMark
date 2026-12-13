import axiosInstance from '../../api/axiosInstance';
import type { CurrentPulse, RedDot } from '../../types/pulse';

export async function getCurrentPulse(): Promise<CurrentPulse | null> {
    const response = await axiosInstance.get<{ pulse: CurrentPulse | null }>('/pulses/current');
    return response.data.pulse;
}

export async function respondToPulse(pulseId: number, responseText: string): Promise<void> {
    await axiosInstance.post(`/pulses/${pulseId}/respond`, { responseText });
}

/** Today's red dots: employees who missed every availability check of the day. */
export async function getTodayRedDots(): Promise<RedDot[]> {
    const response = await axiosInstance.get<RedDot[]>('/pulses/red-dots');
    return response.data;
}
