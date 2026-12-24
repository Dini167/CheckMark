// תוספת של Claude: שליחת התראת דחיפה לכל המכשירים של משתמש. מכשיר שביטל את ההרשאה נמחק מהרשימה.
import webpush from 'web-push';
import { env } from '../../config/env';
import { prisma } from '../../common/prisma';

export interface PushMessage {
  title: string;
  body: string;
  /** Page to open when the notification is clicked. */
  url: string;
  /** Notifications with the same tag replace each other instead of piling up. */
  tag: string;
}

export const pushEnabled = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
if (pushEnabled) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);

type Sender = (subscription: webpush.PushSubscription, payload: string) => Promise<unknown>;

const defaultSender: Sender = (subscription, payload) =>
  webpush.sendNotification(subscription, payload, { TTL: 15 * 60, urgency: 'high' });

/** Tests replace the network call and read what would have been sent. */
let sender: Sender = defaultSender;
export const testPushOutbox: { userId: number; message: PushMessage }[] = [];
export function useTestSender() {
  sender = async () => undefined;
}

/** Status codes that mean the subscription is gone for good (the user blocked notifications or reinstalled). */
const GONE = new Set([404, 410]);

export async function sendPush(userId: number, message: PushMessage): Promise<number> {
  if (!pushEnabled && sender === defaultSender) return 0;
  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  if (sender !== defaultSender) testPushOutbox.push({ userId, message });

  const payload = JSON.stringify(message);
  const results = await Promise.allSettled(
    subscriptions.map((s) => sender({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)),
  );
  const gone = subscriptions.filter((_, i) => {
    const r = results[i];
    return r?.status === 'rejected' && GONE.has((r.reason as { statusCode?: number }).statusCode ?? 0);
  });
  if (gone.length > 0) await prisma.pushSubscription.deleteMany({ where: { id: { in: gone.map((s) => s.id) } } });
  results.forEach((r) => {
    if (r.status === 'rejected' && !GONE.has((r.reason as { statusCode?: number }).statusCode ?? 0)) {
      console.error('Push failed:', (r.reason as Error).message);
    }
  });
  return results.filter((r) => r.status === 'fulfilled').length;
}
