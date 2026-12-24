// תוספת של Claude: בדיקות למודול ההיעדרויות
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/common/prisma';
import {
  FRI,
  MON,
  NEXT_SUN,
  SUN,
  THU,
  TUE,
  WED,
  api,
  backdateJoin,
  createEmployee,
  createLeader,
  resetDb,
  travelTo,
  type TestUser,
} from './helpers';

let leader: TestUser;
let employee: TestUser;

beforeEach(async () => {
  await resetDb();
  leader = await createLeader();
  employee = await createEmployee(leader.joinCode!);
  await backdateJoin(employee.id);
  travelTo(SUN, '09:00');
});

const request = (user: TestUser, body: Record<string, unknown>) => api().post('/api/leave').set(user.auth).send(body);
const dayStatus = async (user: TestUser, day: string) => {
  const res = await api().get('/api/attendance/calendar?month=2030-01').set(user.auth).expect(200);
  return res.body.days.find((d: { date: string }) => d.date === day);
};

describe('leave requests', () => {
  it('counts only work days, and an approved vacation is not a missing day', async () => {
    // Sunday–Saturday: 5 work days (Friday and Saturday are not counted)
    const created = await request(employee, { type: 'VACATION', fromDate: SUN, toDate: '2030-01-12' }).expect(201);
    expect(created.body).toMatchObject({ status: 'PENDING', workDays: 5, type: 'VACATION' });

    let mine = await api().get('/api/leave/mine?year=2030').set(employee.auth).expect(200);
    expect(mine.body.balance).toEqual({ year: 2030, entitlement: 12, used: 0, pending: 5, remaining: 12 });

    travelTo(NEXT_SUN, '09:00');
    expect((await dayStatus(employee, MON)).status).toBe('MISSING');
    expect((await dayStatus(employee, MON)).leave).toMatchObject({ status: 'PENDING' });

    await api()
      .patch(`/api/leave/${created.body.id}/review`)
      .set(leader.auth)
      .send({ decision: 'APPROVED' })
      .expect(200);
    await api()
      .patch(`/api/leave/${created.body.id}/review`)
      .set(leader.auth)
      .send({ decision: 'REJECTED' })
      .expect(409);

    expect((await dayStatus(employee, MON)).status).toBe('LEAVE');
    mine = await api().get('/api/leave/mine?year=2030').set(employee.auth).expect(200);
    expect(mine.body.balance).toMatchObject({ used: 5, pending: 0, remaining: 7 });
  });

  it('skips the team non-working days', async () => {
    await prisma.nonWorkingDay.create({
      data: { teamId: leader.teamId, date: new Date(`${TUE}T00:00:00Z`), type: 'HOLIDAY', note: 'חג' },
    });
    const created = await request(employee, { type: 'RESERVE_DUTY', fromDate: MON, toDate: WED }).expect(201);
    expect(created.body.workDays).toBe(2);
  });

  it('blocks vacation beyond the balance, including pending requests', async () => {
    await api().patch(`/api/leave/entitlement/${employee.id}`).set(leader.auth).send({ days: 3 }).expect(200);
    await request(employee, { type: 'VACATION', fromDate: MON, toDate: TUE }).expect(201);
    const tooMuch = await request(employee, { type: 'VACATION', fromDate: WED, toDate: THU }).expect(409);
    expect(tooMuch.body.error.code).toBe('INSUFFICIENT_BALANCE');
    // reserve duty and unpaid leave do not use the balance
    await request(employee, { type: 'UNPAID', fromDate: WED, toDate: THU }).expect(201);
  });

  it('rejects overlaps, ranges with no work days and ranges across years', async () => {
    await request(employee, { type: 'VACATION', fromDate: MON, toDate: WED }).expect(201);
    const overlap = await request(employee, { type: 'UNPAID', fromDate: TUE, toDate: TUE }).expect(409);
    expect(overlap.body.error.code).toBe('LEAVE_OVERLAP');
    const weekend = await request(employee, { type: 'VACATION', fromDate: FRI, toDate: '2030-01-12' }).expect(400);
    expect(weekend.body.error.code).toBe('NO_WORK_DAYS');
    await request(employee, { type: 'VACATION', fromDate: '2030-12-30', toDate: '2031-01-02' }).expect(400);
    await request(employee, { type: 'VACATION', fromDate: TUE, toDate: MON }).expect(400);
  });

  it('lets the employee cancel only a pending request of their own', async () => {
    const created = await request(employee, { type: 'VACATION', fromDate: MON, toDate: MON }).expect(201);
    const other = await createEmployee(leader.joinCode!, 'עובד אחר');
    await api().delete(`/api/leave/${created.body.id}`).set(other.auth).expect(404);
    await api().delete(`/api/leave/${created.body.id}`).set(employee.auth).expect(204);
    await api().delete(`/api/leave/${created.body.id}`).set(employee.auth).expect(404);
  });

  it('keeps leaders to their own team and employees out of the review', async () => {
    const created = await request(employee, { type: 'VACATION', fromDate: MON, toDate: MON }).expect(201);
    const otherLeader = await createLeader(80, 'צוות אחר');
    await api()
      .patch(`/api/leave/${created.body.id}/review`)
      .set(otherLeader.auth)
      .send({ decision: 'APPROVED' })
      .expect(404);
    await api()
      .patch(`/api/leave/${created.body.id}/review`)
      .set(employee.auth)
      .send({ decision: 'APPROVED' })
      .expect(403);
    await api().patch(`/api/leave/entitlement/${employee.id}`).set(otherLeader.auth).send({ days: 20 }).expect(404);

    const team = await api().get('/api/leave/team?status=PENDING').set(leader.auth).expect(200);
    expect(team.body).toHaveLength(1);
    expect(team.body[0].balance).toMatchObject({ entitlement: 12, pending: 1 });
    expect((await api().get('/api/leave/team').set(otherLeader.auth).expect(200)).body).toHaveLength(0);
  });

  it('writes the audit log', async () => {
    const created = await request(employee, { type: 'VACATION', fromDate: MON, toDate: MON }).expect(201);
    await api()
      .patch(`/api/leave/${created.body.id}/review`)
      .set(leader.auth)
      .send({ decision: 'REJECTED' })
      .expect(200);
    const actions = (await prisma.auditLog.findMany({ orderBy: { id: 'asc' } })).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['LEAVE_REQUESTED', 'LEAVE_REJECTED']));
  });
});

describe('absences in payroll', () => {
  it('counts approved absences of the month and keeps them in the locked export', async () => {
    const vacation = await request(employee, { type: 'VACATION', fromDate: MON, toDate: TUE }).expect(201);
    await request(employee, { type: 'RESERVE_DUTY', fromDate: WED, toDate: WED }).expect(201); // stays pending
    await api()
      .patch(`/api/leave/${vacation.body.id}/review`)
      .set(leader.auth)
      .send({ decision: 'APPROVED' })
      .expect(200);

    travelTo('2030-02-03', '09:00');
    const payroll = await api().get('/api/salary/team?month=2030-01').set(leader.auth).expect(200);
    const row = payroll.body.members.find((m: { user: { id: number } }) => m.user.id === employee.id);
    expect(row.absences).toEqual({ vacationDays: 2, reserveDutyDays: 0, unpaidLeaveDays: 0, sickDays: 0 });

    const mine = await api().get('/api/salary/me?month=2030-01').set(employee.auth).expect(200);
    expect(mine.body.absences.vacationDays).toBe(2);

    await api().post('/api/salary/locks').set(leader.auth).send({ month: '2030-01' }).expect(201);
    const locked = await api().get('/api/salary/team?month=2030-01').set(leader.auth).expect(200);
    expect(
      locked.body.members.find((m: { user: { id: number } }) => m.user.id === employee.id).absences.vacationDays,
    ).toBe(2);

    const csv = await api().get('/api/salary/export?month=2030-01&format=csv').set(leader.auth).expect(200);
    expect(csv.text).toContain('ימי חופשה');

    // the month is final now: no new absences inside it
    const late = await request(employee, { type: 'UNPAID', fromDate: THU, toDate: THU }).expect(409);
    expect(late.body.error.code).toBe('MONTH_LOCKED');
  });
});
