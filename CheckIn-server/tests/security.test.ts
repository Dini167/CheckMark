// תוספת של Claude: אבטחה — הגבלת ניסיונות, איפוס והחלפת סיסמה, אימות דו־שלבי ויומן שינויים
import { authenticator } from 'otplib';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { testOutbox } from '../src/common/mailer';
import { prisma } from '../src/common/prisma';
import { PASSWORD, SUN, addSession, api, createAdmin, createEmployee, createLeader, inviteLeader, resetDb, travelTo } from './helpers';

beforeEach(async () => {
  await resetDb();
  testOutbox.length = 0;
});

const linkToken = (text: string, path: string) => text.match(new RegExp(`/${path}/([A-Za-z0-9_-]+)`))![1]!;
const resetEmails = () => testOutbox.filter((e) => e.subject.includes('איפוס סיסמה'));
/** Tokens carry their creation time in whole seconds, so a password change must be at least a second later. */
const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));

describe('security — login attempts', () => {
  afterEach(() => {
    delete process.env.RATE_LIMIT_IN_TESTS;
  });

  it('blocks the 11th login attempt for the same email within 15 minutes', async () => {
    process.env.RATE_LIMIT_IN_TESTS = 'true';
    const fresh = request(createApp()); // its own limiter state
    for (let i = 0; i < 10; i++) {
      await fresh.post('/api/auth/login').send({ email: 'victim@test.com', password: 'Wrong12345' }).expect(401);
    }
    const blocked = await fresh.post('/api/auth/login').send({ email: 'victim@test.com', password: 'Wrong12345' }).expect(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    // another account is not affected
    await fresh.post('/api/auth/login').send({ email: 'other@test.com', password: 'Wrong12345' }).expect(401);
  });
});

describe('security — forgot and change password', () => {
  it('a reset link changes the password once, and logs out old sessions', async () => {
    const leader = await createLeader();
    const me = (await api().get('/api/auth/me').set(leader.auth).expect(200)).body;
    travelTo('2030-01-10', '10:00');

    await api().post('/api/auth/forgot-password').send({ email: me.email }).expect(200);
    expect(resetEmails()).toHaveLength(1);
    const token = linkToken(resetEmails()[0]!.text, 'reset-password');

    await nextSecond();
    await api().post('/api/auth/reset-password').send({ token, password: 'NewPassword9' }).expect(200);
    await api().post('/api/auth/reset-password').send({ token, password: 'Another1234' }).expect(404);

    const old = await api().get('/api/auth/me').set(leader.auth).expect(401);
    expect(old.body.error.code).toBe('TOKEN_REVOKED');
    await api().post('/api/auth/login').send({ email: me.email, password: PASSWORD }).expect(401);
    await api().post('/api/auth/login').send({ email: me.email, password: 'NewPassword9' }).expect(200);
  });

  it('answers the same for unknown emails, and expired links do not work', async () => {
    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'nobody@test.com' }).expect(200);
    expect(unknown.body).toEqual({ ok: true });
    expect(resetEmails()).toHaveLength(0);

    const leader = await createLeader();
    const { email } = (await api().get('/api/auth/me').set(leader.auth)).body;
    await api().post('/api/auth/forgot-password').send({ email }).expect(200);
    const token = linkToken(resetEmails()[0]!.text, 'reset-password');
    await prisma.passwordReset.updateMany({ data: { expiresAt: new Date('2000-01-01') } });
    await api().post('/api/auth/reset-password').send({ token, password: 'NewPassword9' }).expect(410);
  });

  it('changing the password needs the current one and returns a new login', async () => {
    const leader = await createLeader();
    travelTo('2030-01-10', '10:00');
    await api().post('/api/auth/change-password').set(leader.auth).send({ currentPassword: 'Wrong1234', newPassword: 'NewPassword9' }).expect(401);

    await nextSecond();
    const res = await api().post('/api/auth/change-password').set(leader.auth).send({ currentPassword: PASSWORD, newPassword: 'NewPassword9' }).expect(200);
    await api().get('/api/auth/me').set({ Authorization: `Bearer ${res.body.token}` }).expect(200);
    await api().get('/api/auth/me').set(leader.auth).expect(401);
  });
});

describe('security — two-factor login for managers', () => {
  it('after setup, login needs a code from the authenticator app', async () => {
    const leader = await createLeader();
    const { email } = (await api().get('/api/auth/me').set(leader.auth)).body;

    const setup = await api().post('/api/auth/2fa/setup').set(leader.auth).expect(200);
    expect(setup.body.otpauthUrl).toMatch(/^otpauth:\/\/totp\/CheckIn:/);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: leader.id } });
    expect(row.twoFactorSecret).not.toContain(setup.body.secret); // stored encrypted

    await api().post('/api/auth/2fa/enable').set(leader.auth).send({ code: '000000' }).expect(400);
    const enabled = await api()
      .post('/api/auth/2fa/enable')
      .set(leader.auth)
      .send({ code: authenticator.generate(setup.body.secret) })
      .expect(200);
    expect(enabled.body.twoFactorEnabled).toBe(true);

    const noCode = await api().post('/api/auth/login').send({ email, password: PASSWORD }).expect(401);
    expect(noCode.body.error.code).toBe('TWO_FACTOR_REQUIRED');
    const wrongPassword = await api().post('/api/auth/login').send({ email, password: 'Wrong1234' }).expect(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS'); // the password is checked first
    await api().post('/api/auth/login').send({ email, password: PASSWORD, code: '000000' }).expect(401);
    await api().post('/api/auth/login').send({ email, password: PASSWORD, code: authenticator.generate(setup.body.secret) }).expect(200);

    await api().post('/api/auth/2fa/disable').set(leader.auth).send({ password: 'Wrong1234' }).expect(401);
    await api().post('/api/auth/2fa/disable').set(leader.auth).send({ password: PASSWORD }).expect(200);
    await api().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  });

  it('is for managers only', async () => {
    const leader = await createLeader();
    const employee = await createEmployee(leader.joinCode!);
    await api().post('/api/auth/2fa/setup').set(employee.auth).expect(403);
  });
});

describe('security — audit log', () => {
  it('records who changed what, per team and per organization, newest first', async () => {
    const admin = await createAdmin();
    const { res } = await inviteLeader(admin);
    const leaderAuth = { Authorization: `Bearer ${res.body.token}` };
    const employee = await createEmployee(res.body.user.team.joinCode, 'יוסי');
    await api().patch(`/api/team/members/${employee.id}/salary`).set(leaderAuth).send({ salary: 55 }).expect(200);
    await addSession(employee.id, SUN, '09:00', '17:00');
    travelTo('2030-02-03', '10:00');
    await api().post('/api/salary/locks').set(leaderAuth).send({ month: '2030-01' }).expect(201);

    const team = await api().get('/api/team/audit').set(leaderAuth).expect(200);
    expect(team.body.map((e: { action: string }) => e.action)).toEqual(['MONTH_LOCKED', 'HOURLY_RATE_CHANGED']);
    expect(team.body[1]).toMatchObject({ actionLabel: 'שינוי שכר שעתי', actor: { name: 'ראש צוות' }, details: { salary: 55 } });

    const org = await api().get('/api/organization/audit').set(admin.auth).expect(200);
    expect(org.body.map((e: { action: string }) => e.action)).toEqual([
      'MONTH_LOCKED',
      'HOURLY_RATE_CHANGED',
      'INVITATION_ACCEPTED',
      'INVITATION_CREATED',
      'ORGANIZATION_CREATED',
    ]);
    const page2 = await api().get(`/api/organization/audit?before=${org.body[1].id}&limit=2`).set(admin.auth).expect(200);
    expect(page2.body.map((e: { action: string }) => e.action)).toEqual(['INVITATION_ACCEPTED', 'INVITATION_CREATED']);

    await api().get('/api/team/audit').set(employee.auth).expect(403);
    const other = await createAdmin('אחר');
    const theirs = await api().get('/api/organization/audit').set(other.auth).expect(200);
    expect(theirs.body.map((e: { action: string }) => e.action)).toEqual(['ORGANIZATION_CREATED']);
  });
});
