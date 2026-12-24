// תוספת של Claude: הרשמה להתראות דחיפה בדפדפן הזה, וביטול.
import { getPushKey, removePushSubscription, savePushSubscription } from '../api/pushApi';

export function pushSupported(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** The VAPID key arrives as base64url text; the browser wants raw bytes. */
function keyToBytes(base64url: string): Uint8Array<ArrayBuffer> {
    const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

async function registration(): Promise<ServiceWorkerRegistration> {
    return (await navigator.serviceWorker.getRegistration('/')) ?? navigator.serviceWorker.register('/sw.js');
}

export async function currentSubscription(): Promise<PushSubscription | null> {
    if (!pushSupported()) return null;
    const existing = await navigator.serviceWorker.getRegistration('/');
    return existing ? existing.pushManager.getSubscription() : null;
}

/** Returns a Hebrew reason when it can't turn on, or null on success. */
export async function enablePush(): Promise<string | null> {
    if (!pushSupported()) return 'הדפדפן הזה לא תומך בהתראות. באייפון צריך קודם להוסיף את האתר למסך הבית.';
    const { enabled, publicKey } = await getPushKey();
    if (!enabled || !publicKey) return 'ההתראות עוד לא הוגדרו בשרת.';
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return 'לא ניתנה הרשאה להתראות. אפשר לשנות את זה בהגדרות האתר בדפדפן.';
    const sw = await registration();
    await navigator.serviceWorker.ready;
    const subscription = (await sw.pushManager.getSubscription())
        ?? (await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) }));
    await savePushSubscription(subscription.toJSON());
    return null;
}

export async function disablePush(): Promise<void> {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await removePushSubscription(subscription.endpoint);
    await subscription.unsubscribe();
}
