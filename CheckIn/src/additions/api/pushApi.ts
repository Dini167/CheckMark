// תוספת של Claude: התראות דחיפה
import api from '../../api/axiosInstance';

export async function getPushKey(): Promise<{ enabled: boolean; publicKey: string | null }> {
    const response = await api.get('/push/public-key');
    return response.data;
}

export async function savePushSubscription(subscription: PushSubscriptionJSON): Promise<void> {
    await api.post('/push/subscriptions', subscription);
}

export async function removePushSubscription(endpoint: string): Promise<void> {
    await api.delete('/push/subscriptions', { data: { endpoint } });
}
