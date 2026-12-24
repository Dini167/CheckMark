// תוספת של Claude: בדיקות ללוח המנהלים
import { beforeEach, describe, expect, it } from 'vitest';
import {
  MON,
  NEXT_SUN,
  SUN,
  WED,
  addSession,
  api,
  backdateJoin,
  createAdmin,
  createEmployee,
  createLeaderIn,
  resetDb,
  setRate,
  travelTo,
  type TestUser,
} from './helpers';

let admin: Awaited<ReturnType<typeof createAdmin>>;
let leader: TestUser;
let employee: TestUser;

beforeEach(async () => {
  await resetDb();
  travelTo(SUN, '08:00');
  admin = await createAdmin();
  leader = await createLeaderIn(admin, 80, 'צוות א');
  employee = await createEmployee(leader.joinCode!);
  await backdateJoin(employee.id);
  await backdateJoin(leader.id);
  await setRate(employee.id, 40);
});

describe('dashboard', () => {
  it('shows the team month: attendance, overtime, home share, pending requests and cost', async () => {
    // employee: Sunday 10h in the office, Monday 5h from home, Tuesday–Thursday missing
    await addSession(employee.id, SUN, '08:00', '18:00');
    await addSession(employee.id, MON, '09:00', '14:00', 'HOME');
    travelTo(NEXT_SUN, '08:00');
    await api()
      .post('/api/leave')
      .set(employee.auth)
      .send({ type: 'VACATION', fromDate: WED, toDate: WED })
      .expect(201);

    const res = await api().get('/api/dashboard/team?month=2030-01').set(leader.auth).expect(200);
    const me = res.body.members.find((m: { user: { id: number } }) => m.user.id === employee.id);
    // missing: Jan 1–3 + Tuesday–Thursday (a vacation that is still pending does not excuse the day)
    expect(me).toMatchObject({ presentDays: 2, missingDays: 6, hours: 15, overtimeHours: 1.4 });
    expect(res.body.pending).toEqual({ corrections: 0, sickNotes: 0, leaveRequests: 1 });
    expect(res.body.hours.homeShare).toBe(33.3);
    expect(res.body.costTrend).toHaveLength(6);
    expect(res.body.costTrend.at(-1)).toMatchObject({ month: '2030-01' });
    expect(res.body.costTrend.at(-1).total).toBe(res.body.payrollTotal);
    expect(res.body.attendance.rate).toBeGreaterThan(0);
  });

  it('sums every team for the organization admin, and keeps roles apart', async () => {
    const second = await createLeaderIn(admin, 90, 'צוות ב');
    await createEmployee(second.joinCode!, 'עובדת שנייה');
    const res = await api().get('/api/dashboard/organization?month=2030-01').set(admin.auth).expect(200);
    expect(res.body.teams.map((t: { team: { name: string } }) => t.team.name)).toEqual(['צוות א', 'צוות ב']);
    expect(res.body.memberCount).toBe(4);

    await api().get('/api/dashboard/organization').set(leader.auth).expect(403);
    await api().get('/api/dashboard/team').set(employee.auth).expect(403);
    await api().get('/api/dashboard/team').set(admin.auth).expect(403);
  });

  it('does not count future days of the current month as missing', async () => {
    travelTo(MON, '12:00');
    const res = await api().get('/api/dashboard/team?month=2030-01').set(leader.auth).expect(200);
    const me = res.body.members.find((m: { user: { id: number } }) => m.user.id === employee.id);
    expect(me.missingDays).toBe(4); // Jan 1–3 and Sunday; Monday is today, the rest is in the future
  });
});
