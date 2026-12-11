import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';

const profile = {
  name: 'Invited user',
  bio: 'Me gusta conocer ideas nuevas.',
  birthdate: '1995-01-01',
  gender: 'hombre',
  city: 'Santiago',
  terms: true,
  valuesConsent: true,
};
const password = 'OnlyFachos-test-2026';

test('affiliates credit only new accounts, preserve the first valid link and count email confirmations', async (t) => {
  const db = openDatabase(':memory:');
  const messages = new Map();
  const server = createApp(db, {
    demoEnabled: true,
    production: true,
    registrationProtection: { enabled: false },
    recoveryMailer: {
      async sendVerification({ email, token }) {
        messages.set(email, token);
      },
    },
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, { body, token, cookie, method = body ? 'POST' : 'GET' } = {}) =>
    fetch(base + path, {
      method,
      redirect: 'manual',
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(cookie && { Cookie: cookie }),
      },
      body: JSON.stringify(body),
    });
  const register = (email, cookie, referralCode) =>
    request('/api/auth/register', {
      body: { ...profile, email, password, verificationFlow: true, referralCode },
      cookie,
    });
  const confirm = async (email) => {
    assert.equal(
      (await request('/api/auth/verify-email', { body: { token: messages.get(email) } })).status,
      200,
    );
  };
  const login = async (email, cookie) =>
    (await (await request('/api/auth/login', { body: { email, password }, cookie })).json()).token;
  const dashboard = (token, method = 'GET') =>
    request('/api/me/affiliate', { token, method }).then((r) => r.json());

  assert.equal((await request('/api/me/affiliate')).status, 401);
  const demo = await (await request('/api/auth/demo', { body: {} })).json();
  assert.equal(
    (await request('/api/me/affiliate', { token: demo.token, method: 'POST' })).status,
    403,
  );
  const [first, second, invited] = [
    'first@example.test',
    'second@example.test',
    'invited@example.test',
  ];
  for (const email of [first, second]) {
    assert.equal((await register(email)).status, 201);
    await confirm(email);
  }
  const firstToken = await login(first);
  const secondToken = await login(second);
  assert.deepEqual(await dashboard(firstToken), { code: null, registrations: 0, confirmed: 0 });
  const [one, same] = await Promise.all([
    dashboard(firstToken, 'POST'),
    dashboard(firstToken, 'POST'),
  ]);
  assert.deepEqual(one, same);
  const two = await dashboard(secondToken, 'POST');
  assert.notEqual(one.code, two.code);
  const valid = await request('/r/' + one.code);
  assert.equal(valid.status, 302);
  assert.equal(valid.headers.get('location'), '/?ref=' + one.code + '#afiliados');
  assert.equal(valid.headers.get('cache-control'), 'no-store');
  const setCookie = valid.headers.get('set-cookie');
  assert.match(setCookie, /Max-Age=2592000.*HttpOnly.*Secure.*SameSite=Lax/);
  const cookie = setCookie.split(';')[0];
  assert.equal((await request('/r/invalid')).headers.get('set-cookie'), null);
  assert.equal(
    (await request('/r/' + one.code, { method: 'HEAD' })).headers.get('set-cookie'),
    null,
  );
  assert.equal((await request('/r/' + two.code, { cookie })).headers.get('set-cookie'), null);

  assert.ok(await login(second, cookie));
  assert.equal((await register(second, cookie)).status, 409);
  assert.deepEqual(await dashboard(firstToken), one);
  const registered = await register(invited, undefined, one.code);
  assert.equal(registered.status, 201);
  assert.deepEqual(await dashboard(firstToken), { ...one, registrations: 1 });
  assert.deepEqual(await dashboard(secondToken), two);
  await confirm(invited);
  assert.deepEqual(await dashboard(firstToken), { ...one, registrations: 1, confirmed: 1 });

  const token = await login(invited);
  const exported = await (await request('/api/me/export', { token })).json();
  assert.ok(exported.affiliate.registeredThroughInvitationAt > 0);
  assert.equal(exported.affiliate.code, null);
  assert.equal((await request('/api/me', { token, method: 'DELETE' })).status, 200);
  assert.deepEqual(await dashboard(firstToken), one);
  assert.equal((await request('/api/me', { token: firstToken, method: 'DELETE' })).status, 200);
  assert.equal((await request('/r/' + one.code)).headers.get('set-cookie'), null);
});
