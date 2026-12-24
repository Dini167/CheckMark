// תוספת של Claude: ייצוא שכר — לראש צוות ולמנהל הארגון
import ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SUN, addSession, api, createAdmin, createEmployee, inviteLeader, resetDb, setRate, travelTo } from './helpers';

beforeEach(resetDb);

/** Collects a binary response body (supertest buffers only text by default). */
const binary = (res: { on: Function }, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

async function setup() {
  const admin = await createAdmin('סטודיו');
  const a = (await inviteLeader(admin, 100, 'צוות א')).res.body;
  const b = (await inviteLeader(admin, 100, 'צוות ב')).res.body;
  const leaderA = { Authorization: `Bearer ${a.token}` };
  const leaderB = { Authorization: `Bearer ${b.token}` };
  const yossi = await createEmployee(a.user.team.joinCode, 'יוסי');
  const roni = await createEmployee(b.user.team.joinCode, 'רוני');
  await setRate(yossi.id, 40);
  await setRate(roni.id, 50);
  await addSession(yossi.id, SUN, '08:00', '18:00'); // 8.6 + 1.4 × 125% = 344 + 70
  await addSession(roni.id, SUN, '09:00', '17:00'); // 8 × 50 = 400
  travelTo('2030-02-03', '10:00');
  return { admin, leaderA, leaderB };
}

describe('payroll export — team leader', () => {
  it('needs a locked month, then returns an Excel sheet with the breakdown and totals', async () => {
    const { leaderA } = await setup();
    const early = await api().get('/api/salary/export?month=2030-01').set(leaderA).expect(409);
    expect(early.body.error.code).toBe('MONTH_NOT_LOCKED');

    await api().post('/api/salary/locks').set(leaderA).send({ month: '2030-01' }).expect(201);
    const res = await api().get('/api/salary/export?month=2030-01').set(leaderA).buffer(true).parse(binary).expect(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="payroll-2030-01.xlsx"');

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(res.body);
    const sheet = workbook.worksheets[0]!;
    expect(sheet.views[0]?.rightToLeft).toBe(true);
    const values = (r: number) => (sheet.getRow(r).values as unknown[]).slice(1);
    expect(values(1)).toContain('שעות נוספות 125%');
    const yossi = [2, 3].map(values).find((v) => v[1] === 'יוסי')!;
    expect(yossi).toEqual(['צוות א', 'יוסי', expect.any(String), 'עובד', 40, 8.6, 1.4, 0, 0, 0, 0, 0, 0, 344, 70, 0, 0, 414]);
    expect(values(4)[0]).toBe('סה"כ');
  });

  it('CSV for payroll software; only leaders may export', async () => {
    const { leaderA } = await setup();
    await api().post('/api/salary/locks').set(leaderA).send({ month: '2030-01' }).expect(201);
    const res = await api().get('/api/salary/export?month=2030-01&format=csv').set(leaderA).expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text.startsWith('\uFEFF')).toBe(true);
    expect(res.text).toContain('צוות א,יוסי,');
    expect(res.text).not.toContain('רוני'); // another team

    const employee = await createEmployee((await api().get('/api/team').set(leaderA)).body.joinCode, 'נועה');
    await api().get('/api/salary/export?month=2030-01').set(employee.auth).expect(403);
  });
});

describe('payroll export — organization admin', () => {
  it('sums every team, locks all teams at once and exports one file', async () => {
    const { admin, leaderA } = await setup();
    await api().post('/api/salary/locks').set(leaderA).send({ month: '2030-01' }).expect(201);

    const summary = await api().get('/api/organization/payroll?month=2030-01').set(admin.auth).expect(200);
    expect(summary.body.allLocked).toBe(false);
    expect(summary.body.teams.map((t: { team: { name: string }; isLocked: boolean }) => [t.team.name, t.isLocked])).toEqual([
      ['צוות א', true],
      ['צוות ב', false],
    ]);

    const blocked = await api().get('/api/organization/payroll/export?month=2030-01').set(admin.auth).expect(409);
    expect(blocked.body.error.message).toContain('צוות ב');

    const locked = await api().post('/api/organization/payroll/lock').set(admin.auth).send({ month: '2030-01' }).expect(201);
    expect(locked.body.allLocked).toBe(true);
    await api().post('/api/organization/payroll/lock').set(admin.auth).send({ month: '2030-01' }).expect(409);

    const csv = await api().get('/api/organization/payroll/export?month=2030-01&format=csv').set(admin.auth).expect(200);
    expect(csv.text).toContain('צוות א,יוסי,');
    expect(csv.text).toContain('צוות ב,רוני,');
  });

  it('cannot lock the current month; leaders and other organizations have no access', async () => {
    const { admin, leaderA } = await setup();
    await api().post('/api/organization/payroll/lock').set(admin.auth).send({ month: '2030-02' }).expect(400);
    await api().get('/api/organization/payroll?month=2030-01').set(leaderA).expect(403);

    const other = await createAdmin('אחר');
    const theirs = await api().get('/api/organization/payroll?month=2030-01').set(other.auth).expect(200);
    expect(theirs.body.teams).toEqual([]);
  });
});
