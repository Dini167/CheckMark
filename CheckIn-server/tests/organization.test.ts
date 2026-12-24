// תוספת של Claude: בדיקות הארגון — הזמנות, הרשאות והגדרות שכר.
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/common/prisma';
import { PASSWORD, SUN, addSession, api, createAdmin, createEmployee, inviteLeader, resetDb, setRate, travelTo } from './helpers';

beforeEach(resetDb);

describe('organization — invitations', () => {
  it('an invited team leader gets a new team in the organization, with the hourly rate from the invitation', async () => {
    const admin = await createAdmin('סטודיו');
    const { res } = await inviteLeader(admin, 90, 'צוות עיצוב');

    expect(res.body.user).toMatchObject({ role: 'TEAM_LEADER', salary: 90, team: { name: 'צוות עיצוב' }, organization: { name: 'סטודיו' } });
    expect(res.body.user.team.joinCode).toMatch(/^TEAM-[A-Z0-9]{5}$/);

    const org = await api().get('/api/organization').set(admin.auth).expect(200);
    expect(org.body.teams).toEqual([expect.objectContaining({ name: 'צוות עיצוב', memberCount: 1, leader: { id: res.body.user.id, name: 'ראש צוות' } })]);
  });

  it('employees who join with the code belong to the organization', async () => {
    const admin = await createAdmin();
    const { res } = await inviteLeader(admin);
    const employee = await createEmployee(res.body.user.team.joinCode);
    const me = await api().get('/api/auth/me').set(employee.auth).expect(200);
    expect(me.body.organization).toEqual({ id: admin.organizationId, name: 'ארגון בדיקות' });
  });

  it('shows the invitation before joining, and a link works only once', async () => {
    const admin = await createAdmin('סטודיו');
    const { token } = await inviteLeader(admin, 80, 'צוות א');

    await api().get(`/api/auth/invitations/${token}`).expect(409);
    const again = await api().post('/api/auth/invitations/accept').send({ token, name: 'מישהו', password: PASSWORD }).expect(409);
    expect(again.body.error.code).toBe('INVITATION_USED');
  });

  it('a preview shows the organization; an unknown or expired link is refused', async () => {
    const admin = await createAdmin('סטודיו');
    const created = await api()
      .post('/api/organization/invitations')
      .set(admin.auth)
      .send({ email: 'Lead@Test.com', role: 'TEAM_LEADER', teamName: 'צוות ב' })
      .expect(201);
    expect(created.body).toMatchObject({ email: 'lead@test.com', status: 'PENDING', emailSent: false });
    const token = created.body.inviteUrl.split('/invite/')[1];

    const preview = await api().get(`/api/auth/invitations/${token}`).expect(200);
    expect(preview.body).toMatchObject({ organizationName: 'סטודיו', email: 'lead@test.com', role: 'TEAM_LEADER', teamName: 'צוות ב' });

    await api().get('/api/auth/invitations/not-a-real-token-at-all-123').expect(404);
    await prisma.invitation.updateMany({ data: { expiresAt: new Date('2000-01-01') } });
    const expired = await api().post('/api/auth/invitations/accept').send({ token, name: 'ליאת', password: PASSWORD }).expect(410);
    expect(expired.body.error.code).toBe('INVITATION_EXPIRED');
  });

  it('only the hash of the link is stored', async () => {
    const admin = await createAdmin();
    const created = await api().post('/api/organization/invitations').set(admin.auth).send({ email: 'a@test.com', role: 'ORG_ADMIN' }).expect(201);
    const token = created.body.inviteUrl.split('/invite/')[1];
    const row = await prisma.invitation.findFirstOrThrow();
    expect(row.tokenHash).toHaveLength(64);
    expect(row.tokenHash).not.toContain(token);
  });

  it('a new invitation to the same email replaces the old one; revoked links stop working', async () => {
    const admin = await createAdmin();
    const send = () => api().post('/api/organization/invitations').set(admin.auth).send({ email: 'x@test.com', role: 'ORG_ADMIN' }).expect(201);
    const first = await send();
    const second = await send();
    await api().get(`/api/auth/invitations/${first.body.inviteUrl.split('/invite/')[1]}`).expect(404);

    await api().delete(`/api/organization/invitations/${second.body.id}`).set(admin.auth).expect(204);
    await api().get(`/api/auth/invitations/${second.body.inviteUrl.split('/invite/')[1]}`).expect(404);
  });

  it('refuses inviting a registered email, and a team leader invitation without a team name', async () => {
    const admin = await createAdmin();
    const me = await api().get('/api/auth/me').set(admin.auth).expect(200);
    await api().post('/api/organization/invitations').set(admin.auth).send({ email: me.body.email, role: 'ORG_ADMIN' }).expect(409);
    const res = await api().post('/api/organization/invitations').set(admin.auth).send({ email: 'n@test.com', role: 'TEAM_LEADER' }).expect(400);
    expect(res.body.error.details[0].field).toBe('teamName');
  });
});

describe('organization — permissions', () => {
  it('only an org admin can manage the organization', async () => {
    const admin = await createAdmin();
    const { res } = await inviteLeader(admin);
    const leaderAuth = { Authorization: `Bearer ${res.body.token}` };
    const employee = await createEmployee(res.body.user.team.joinCode);

    await api().get('/api/organization').expect(401);
    await api().get('/api/organization').set(leaderAuth).expect(403);
    await api().get('/api/organization').set(employee.auth).expect(403);
    await api().post('/api/organization/invitations').set(leaderAuth).send({ email: 'z@test.com', role: 'ORG_ADMIN' }).expect(403);
  });

  it('an admin never sees or changes another organization', async () => {
    const a = await createAdmin('ארגון א');
    const b = await createAdmin('ארגון ב');
    await inviteLeader(a, 80, 'צוות של א');
    const invite = await api().post('/api/organization/invitations').set(a.auth).send({ email: 'q@test.com', role: 'ORG_ADMIN' }).expect(201);

    const orgB = await api().get('/api/organization').set(b.auth).expect(200);
    expect(orgB.body.teams).toEqual([]);
    expect((await api().get('/api/organization/invitations').set(b.auth).expect(200)).body).toEqual([]);
    await api().delete(`/api/organization/invitations/${invite.body.id}`).set(b.auth).expect(404);
  });
});

describe('organization — pay settings', () => {
  it('public sector: overtime starts after 8 hours instead of 8.6', async () => {
    const admin = await createAdmin();
    const { res } = await inviteLeader(admin);
    const employee = await createEmployee(res.body.user.team.joinCode);
    await setRate(employee.id, 40);
    await addSession(employee.id, SUN, '09:00', '18:00'); // 9h
    travelTo('2030-01-15', '10:00');

    const privateSector = await api().get('/api/salary/me?month=2030-01').set(employee.auth).expect(200);
    expect(privateSector.body).toMatchObject({ regularHours: 8.6, overtime125Hours: 0.4 });

    const updated = await api().patch('/api/organization').set(admin.auth).send({ workWeek: 'PUBLIC_5' }).expect(200);
    expect(updated.body.workWeek).toBe('PUBLIC_5');
    const publicSector = await api().get('/api/salary/me?month=2030-01').set(employee.auth).expect(200);
    expect(publicSector.body).toMatchObject({ regularHours: 8, overtime125Hours: 1 });
  });

  it('validates the settings', async () => {
    const admin = await createAdmin();
    await api().patch('/api/organization').set(admin.auth).send({ shortDay: 6 }).expect(400);
    await api().patch('/api/organization').set(admin.auth).send({}).expect(400);
  });
});
