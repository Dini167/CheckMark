// תוספת של Claude: בדיקות לכניסה עם Google / Microsoft (עם אימות מדומה של האסימון)
import { authenticator } from 'otplib';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { useTestVerifier } from '../src/modules/auth/auth.sso';
import { api, createEmployee, createLeader, resetDb, type TestUser } from './helpers';

/** A fake token is "<subject>|<email>"; anything else is rejected, like a forged token. */
beforeAll(() =>
  useTestVerifier(async (_provider, idToken) => {
    const [subject, email] = idToken.split('|');
    if (!subject || !email || !idToken.startsWith('valid-')) throw new Error('bad signature');
    return { subject, email };
  }),
);

const token = (subject: string, email = 'someone@gmail.com') => `valid-${subject}|${email}`;

let leader: TestUser;
let employee: TestUser;

beforeEach(async () => {
  await resetDb();
  leader = await createLeader();
  employee = await createEmployee(leader.joinCode!);
});

describe('sign in with Google / Microsoft', () => {
  it('works only after the user linked the account while signed in', async () => {
    const before = await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'GOOGLE', idToken: token('google-user-1') })
      .expect(401);
    expect(before.body.error.code).toBe('SSO_NOT_LINKED');

    const linked = await api()
      .post('/api/auth/sso/identities')
      .set(employee.auth)
      .send({ provider: 'GOOGLE', idToken: token('google-user-1') })
      .expect(200);
    expect(linked.body).toEqual([{ provider: 'GOOGLE', email: 'someone@gmail.com', createdAt: expect.any(String) }]);

    const login = await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'GOOGLE', idToken: token('google-user-1') })
      .expect(200);
    expect(login.body.user.id).toBe(employee.id);
    // the same subject at the other provider is a different account
    await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'MICROSOFT', idToken: token('google-user-1') })
      .expect(401);
  });

  it('rejects a token that fails verification', async () => {
    const res = await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'GOOGLE', idToken: 'forged-token-that-is-long-enough' })
      .expect(401);
    expect(res.body.error.code).toBe('SSO_INVALID_TOKEN');
  });

  it('never links one external account to two users, and can be unlinked', async () => {
    await api()
      .post('/api/auth/sso/identities')
      .set(employee.auth)
      .send({ provider: 'MICROSOFT', idToken: token('tenant:oid') })
      .expect(200);
    const taken = await api()
      .post('/api/auth/sso/identities')
      .set(leader.auth)
      .send({ provider: 'MICROSOFT', idToken: token('tenant:oid') })
      .expect(409);
    expect(taken.body.error.code).toBe('SSO_ALREADY_LINKED');

    await api().delete('/api/auth/sso/identities/MICROSOFT').set(employee.auth).expect(200);
    await api().delete('/api/auth/sso/identities/MICROSOFT').set(employee.auth).expect(404);
    await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'MICROSOFT', idToken: token('tenant:oid') })
      .expect(401);
  });

  it('still asks managers with two-factor login for the code', async () => {
    const setup = await api().post('/api/auth/2fa/setup').set(leader.auth).expect(200);
    await api()
      .post('/api/auth/2fa/enable')
      .set(leader.auth)
      .send({ code: authenticator.generate(setup.body.secret) })
      .expect(200);
    await api()
      .post('/api/auth/sso/identities')
      .set(leader.auth)
      .send({ provider: 'GOOGLE', idToken: token('leader-google') })
      .expect(200);

    const noCode = await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'GOOGLE', idToken: token('leader-google') })
      .expect(401);
    expect(noCode.body.error.code).toBe('TWO_FACTOR_REQUIRED');
    await api()
      .post('/api/auth/sso/login')
      .send({ provider: 'GOOGLE', idToken: token('leader-google'), code: authenticator.generate(setup.body.secret) })
      .expect(200);
  });

  it('tells the client which providers are configured', async () => {
    const res = await api().get('/api/auth/sso/config').expect(200);
    expect(res.body).toEqual({ google: null, microsoft: null });
  });
});
