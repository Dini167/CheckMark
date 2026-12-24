// תוספת של Claude: מנויים, שליחת בדיקות הזמינות בזמן, והודעה לראש הצוות על בקשה חדשה.
import type { AuthUser } from '../../common/auth';
import { now } from '../../common/clock';
import type { AppEvents } from '../../common/events';
import { prisma } from '../../common/prisma';
import { rules } from '../../config/rules';
import { env } from '../../config/env';
import { expiresAt } from '../pulses/pulses.service';
import { pushEnabled, sendPush } from './push.sender';
import type { SubscriptionInput } from './push.schemas';

export function publicKey() {
  return { enabled: pushEnabled, publicKey: pushEnabled ? env.VAPID_PUBLIC_KEY! : null };
}

/** One row per browser. A browser that moves to another user (shared computer) is moved with it. */
export async function subscribe(user: AuthUser, input: SubscriptionInput) {
  await prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: { userId: user.id, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth },
    update: { userId: user.id, p256dh: input.keys.p256dh, auth: input.keys.auth },
  });
}

export async function unsubscribe(user: AuthUser, endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { userId: user.id, endpoint } });
}

/**
 * Sends every availability check that is due and was not sent yet.
 * Each check is claimed with an atomic update first, so two server instances never send it twice.
 * A check is sent only while the employee is still clocked in from home — otherwise it does not count anyway.
 */
export async function deliverDuePulses(): Promise<number> {
  const at = now();
  const responseMs = rules.pulseResponseMinutes * 60_000;
  const due = await prisma.pulse.findMany({
    where: { notifiedAt: null, answeredAt: null, scheduledAt: { lte: at, gt: new Date(at.getTime() - responseMs) } },
    select: { id: true, userId: true, scheduledAt: true },
  });

  let sent = 0;
  for (const pulse of due) {
    const claimed = await prisma.pulse.updateMany({
      where: { id: pulse.id, notifiedAt: null },
      data: { notifiedAt: at },
    });
    if (claimed.count === 0) continue;
    const openHomeSession = await prisma.attendanceSession.findFirst({
      where: { userId: pulse.userId, location: 'HOME', clockOut: null, clockIn: { lte: pulse.scheduledAt } },
      select: { id: true },
    });
    if (!openHomeSession) continue;
    const minutesLeft = Math.max(1, Math.round((expiresAt(pulse).getTime() - at.getTime()) / 60_000));
    await sendPush(pulse.userId, {
      title: 'בדיקת זמינות',
      body: `נא לאשר שאת/ה ליד המחשב — נשארו ${minutesLeft} דקות`,
      url: '/',
      tag: `pulse-${pulse.id}`,
    });
    sent++;
  }
  return sent;
}

const REQUEST_TEXT: Record<AppEvents['requestSubmitted']['kind'], { body: string; url: string }> = {
  CORRECTION: { body: 'שלח/ה בקשה לתיקון שעות', url: '/team-leader/correction-requests' },
  SICK_NOTE: { body: 'שלח/ה אישור מחלה', url: '/team-leader/sick-notes' },
  LEAVE: { body: 'ביקש/ה היעדרות', url: '/team-leader/leave-requests' },
};

export async function notifyLeader(event: AppEvents['requestSubmitted']) {
  if (event.teamId === null) return;
  const [team, employee] = await Promise.all([
    prisma.team.findUnique({ where: { id: event.teamId }, select: { leaderId: true } }),
    prisma.user.findUnique({ where: { id: event.userId }, select: { name: true } }),
  ]);
  if (!team || !employee || team.leaderId === event.userId) return;
  const text = REQUEST_TEXT[event.kind];
  await sendPush(team.leaderId, {
    title: 'בקשה חדשה לאישור',
    body: `${employee.name} ${text.body}`,
    url: text.url,
    tag: `request-${event.kind}`,
  });
}

const SCHEDULER_INTERVAL_MS = 20_000;

/** Started by server.ts only (not in tests): checks for due pulses every 20 seconds. */
export function startPushScheduler(): () => void {
  if (!pushEnabled) return () => undefined;
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    deliverDuePulses()
      .catch((err) => console.error('Push scheduler failed:', err))
      .finally(() => {
        running = false;
      });
  }, SCHEDULER_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
