import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.mjs';
import { openDatabase } from '../server/db.mjs';
import { referralCodeFrom } from '../src/referrals.mjs';

test('web browsers cannot register, sign in or use an old session to access the community', async (t) => {
  const db = openDatabase(':memory:');
  const origin = 'https://onlyfachos.webrom.cc';
  const app = createApp(db, { origins: origin + ',https://localhost', recoveryMailer: null });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise(r => server.close(r)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, body, extra = {}) => fetch(base + path, {
    method: body ? 'POST' : 'GET', redirect: 'manual',
    headers: { 'Content-Type': 'application/json', ...extra }, body: body && JSON.stringify(body),
  });
  const body = { name: 'Mobile User', bio: 'Mi curiosidad por aprender.', email: 'mobile@example.test', password: 'OnlyFachos-test-2026',
    birthdate: '1995-01-01', gender: 'hombre', city: 'Santiago', terms: true, valuesConsent: true };
  assert.equal((await request('/api/auth/register', body, { Origin: origin })).status, 403);
  const native = await request('/api/auth/register', body, { Origin: 'https://localhost' });
  assert.equal(native.status, 201);
  const session = await native.json();
  for (const path of ['/api/me', '/api/profiles', '/api/conversations', '/api/me/affiliate']) {
    for (const headers of [{ Origin: origin }, { 'Sec-Fetch-Site': 'same-origin' }]) {
      const blocked = await request(path, null, { ...headers, Cookie: 'rigthnder_session=' + session.token });
      assert.equal(blocked.status, 403, path);
      assert.equal((await blocked.json()).code, 'APP_REQUIRED');
    }
  }
  assert.equal((await request('/api/auth/login', body, { Origin: origin })).status, 403);
  assert.equal((await request('/api/me', null, { Origin: 'https://localhost', Authorization: 'Bearer ' + session.token })).status, 200);
  assert.equal((await request('/api/auth/moderation-login', body, { Origin: origin })).status, 403);
  db.prepare("UPDATE users SET moderation_role='admin' WHERE id=?").run(session.user.id);
  const admin = await request('/api/auth/moderation-login', body, { Origin: origin });
  assert.equal(admin.status, 200);
  const adminSession = await admin.json();
  assert.equal((await request('/api/moderation/me', null, { Origin: origin, Cookie: 'rigthnder_session=' + adminSession.token })).status, 200);
  for (const page of ['/app', '/app/', '/demo', '/demo/']) {
    const redirect = await request(page);
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), '/#afiliados');
  }
  assert.equal((await request('/api/auth/resend-verification', { email: body.email }, { Origin: origin })).status, 503);
});

test('referrals accept the public invitation link used during app registration', () => {
  const code = 'a'.repeat(22);
  assert.equal(referralCodeFrom(code), code);
  assert.equal(referralCodeFrom('https://onlyfachos.webrom.cc/r/' + code), code);
  assert.equal(referralCodeFrom(''), '');
  assert.throws(() => referralCodeFrom('https://other.example/r/' + code));
});
