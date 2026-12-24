// תוספת של Claude: בדיקות להתראות הדחיפה
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setClock } from '../src/common/clock';
import { prisma } from '../src/common/prisma';
import { testPushOutbox, useTestSender } from '../src/modules/push/push.sender';
import { deliverDuePulses } from '../src/modules/push/push.service';
import { MON, api, backdateJoin, createEmployee, createLeader, resetDb, travelTo, type TestUser } from './helpers';

const SUBSCRIPTION = {
  endpoint: 'https://push.example.com/send/abc',
  keys: { p256dh: 'BPublicKeyOfTheBrowser', auth: 'secret' },
};

let leader: TestUser;
let employee: TestUser;

beforeAll(() => useTestSender());

beforeEach(async () => {
  await resetDb();
  testPushOutbox.length = 0;
  leader = await createLeader();
  employee = await createEmployee(leader.joinCode!);
  await backdateJoin(employee.id);
  travelTo(MON, '09:00');
});

describe('push notifications', () => {
  it('says whether push is configured, without needing a login', async () => {
    const res = await api().get('/api/push/public-key').expect(200);
    expect(res.body).toEqual({ enabled: false, publicKey: null });
  });

  it('stores one subscription per browser and moves it to whoever signs in there', async () => {
    await api().post('/api/push/subscriptions').send(SUBSCRIPTION).expect(401);
    await api().post('/api/push/subscriptions').set(employee.auth).send(SUBSCRIPTION).expect(204);
    await api().post('/api/push/subscriptions').set(employee.auth).send(SUBSCRIPTION).expect(204);
    expect(await prisma.pushSubscription.count()).toBe(1);

    await api().post('/api/push/subscriptions').set(leader.auth).send(SUBSCRIPTION).expect(204);
    expect((await prisma.pushSubscription.findFirstOrThrow()).userId).toBe(leader.id);

    await api()
      .delete('/api/push/subscriptions')
      .set(leader.auth)
      .send({ endpoint: SUBSCRIPTION.endpoint })
      .expect(204);
    expect(await prisma.pushSubscription.count()).toBe(0);
    await api()
      .post('/api/push/subscriptions')
      .set(employee.auth)
      .send({ ...SUBSCRIPTION, endpoint: 'http://not-secure.example.com' })
      .expect(400);
  });

  it('sends each due availability check once, only while the employee works from home', async () => {
    await api().post('/api/attendance/clock-in').set(employee.auth).send({ location: 'HOME' }).expect(201);
    const pulses = await prisma.pulse.findMany({ where: { userId: employee.id }, orderBy: { scheduledAt: 'asc' } });
    expect(pulses.length).toBeGreaterThan(0);

    expect(await deliverDuePulses()).toBe(0); // nothing is due yet

    setClock(() => new Date(pulses[0]!.scheduledAt.getTime() + 1000));
    expect(await deliverDuePulses()).toBe(1);
    expect(await deliverDuePulses()).toBe(0); // never twice
    expect(testPushOutbox).toHaveLength(1);
    expect(testPushOutbox[0]).toMatchObject({ userId: employee.id, message: { title: 'בדיקת זמינות', url: '/' } });

    // after clocking out, the next check is not sent
    await api().post('/api/attendance/clock-out').set(employee.auth).send({ dailySummary: 'סיכום' }).expect(200);
    const last = pulses.at(-1)!;
    if (last.id !== pulses[0]!.id) {
      setClock(() => new Date(last.scheduledAt.getTime() + 1000));
      expect(await deliverDuePulses()).toBe(0);
    }
  });

  it('tells the team leader about a new request in the background', async () => {
    await api()
      .post('/api/leave')
      .set(employee.auth)
      .send({ type: 'VACATION', fromDate: MON, toDate: MON })
      .expect(201);
    await vi.waitFor(() => expect(testPushOutbox).toHaveLength(1));
    expect(testPushOutbox[0]).toMatchObject({ userId: leader.id, message: { title: 'בקשה חדשה לאישור' } });
    expect(testPushOutbox[0]!.message.body).toContain('ביקש/ה היעדרות');
  });
});
