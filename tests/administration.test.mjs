import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID, createHash } from 'node:crypto';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { adminPasswordHash } from '../server/admin-auth.mjs';
import { recordRegistrationMetadata } from '../server/registration-metadata.mjs';

const origin = 'http://localhost:3000';
const password = 'Admin-fixture-private-2026!';
const hash = (text) => createHash('sha256').update(text).digest('hex');

async function fixture(t, options = {}) {
  const db = openDatabase(':memory:');
  const digest = await adminPasswordHash(password);
  db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(
    'operator',
    'admin',
    digest,
    Date.now(),
  );
  db.prepare("INSERT INTO admin_permissions VALUES('operator','owner')").run();
  const server = createApp(db, { demoEnabled: true, ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(
    path,
    { body, method = body ? 'POST' : 'GET', cookie, csrf, bearer, headers = {} } = {},
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        Origin: origin,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(csrf ? { 'X-Admin-CSRF': csrf } : {}),
        ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    return {
      status: response.status,
      data,
      headers: response.headers,
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }
  const login = async () => {
    const response = await request('/api/admin/login', { body: { username: 'admin', password } });
    assert.equal(response.status, 200);
    return { cookie: response.cookie, csrf: response.data.csrf };
  };
  function user(id, extra = {}) {
    db.prepare(
      `INSERT INTO users(id,email,name,birthdate,gender,city,consent_at,created_at,password,google_sub)
      VALUES(?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      id + '@example.com',
      id,
      '1995-01-01',
      'otro',
      'Madrid',
      new Date().toISOString(),
      new Date().toISOString(),
      'private-password-hash',
      'google-secret-' + id,
    );
    for (const [key, value] of Object.entries(extra)) {
      assert.ok(
        [
          'demo',
          'seed',
          'moderation_role',
          'moderation_status',
          'created_at',
          'last_seen',
          'email_verified_at',
          'community_json',
        ].includes(key),
      );
      db.prepare(`UPDATE users SET ${key}=? WHERE id=?`).run(value, id);
    }
    const token = randomUUID();
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token), id, Date.now() + 3_600_000);
    return { id, token, session: hash(token) };
  }
  return { db, request, login, user, base };
}

test('admin access is independent of app roles, denies native/cross-site and enforces CSRF', async (t) => {
  const f = await fixture(t);
  const normal = f.user('normal'),
    moderator = f.user('moderator', { moderation_role: 'admin' });
  assert.equal((await f.request('/api/admin/summary')).status, 401);
  for (const u of [normal, moderator])
    assert.equal((await f.request('/api/admin/users', { bearer: u.token })).status, 401);
  assert.equal(
    (
      await f.request('/api/admin/login', {
        body: { username: 'admin', password },
        headers: { Origin: 'https://localhost' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request('/api/admin/login', {
        body: { username: 'admin', password },
        headers: { Origin: '' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request('/api/admin/login', {
        body: { username: 'admin', password },
        headers: { Origin: 'https://evil.example' },
      })
    ).status,
    403,
  );
  assert.equal(
    (await f.request('/api/admin/users', { headers: { Origin: 'capacitor://localhost' } })).status,
    403,
  );
  const logged = await f.request('/api/admin/login', { body: { username: 'admin', password } });
  assert.match(logged.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(logged.headers.get('set-cookie'), /SameSite=Strict/i);
  assert.match(logged.headers.get('set-cookie'), /Path=\/api\/admin/i);
  assert.equal(logged.data.token, undefined);
  const session = { cookie: logged.cookie, csrf: logged.data.csrf };
  const me = await f.request('/api/admin/me', session);
  assert.equal(me.data.username, 'admin');
  assert.equal(me.headers.get('cache-control'), 'no-store');
  assert.equal((await f.request('/api/me', session)).status, 403); // admin never grants app access
  assert.equal(
    (
      await f.request('/api/admin/users', {
        ...session,
        headers: { 'Sec-Fetch-Site': 'cross-site' },
      })
    ).status,
    403,
  );
  assert.equal(
    (await f.request('/api/admin/logout', { cookie: session.cookie, method: 'POST', body: {} }))
      .status,
    403,
  );
  assert.equal(
    (await f.request('/api/admin/logout', { ...session, method: 'POST', body: {} })).status,
    200,
  );
  assert.equal((await f.request('/api/admin/me', session)).status, 401);
});

test('admin login has persistent per-username throttling and inactive sessions expire', async (t) => {
  const f = await fixture(t);
  for (let i = 0; i < 5; i++)
    assert.equal(
      (await f.request('/api/admin/login', { body: { username: 'admin', password: 'wrong' } }))
        .status,
      401,
    );
  assert.equal(
    (await f.request('/api/admin/login', { body: { username: 'admin', password } })).status,
    429,
  );
  assert.equal(f.db.prepare('SELECT count FROM admin_login_attempts').get().count, 5);
  f.db.exec('DELETE FROM admin_login_attempts');
  const session = await f.login();
  f.db.prepare('UPDATE admin_sessions SET last_used_at=?').run(Date.now() - 31 * 60_000);
  assert.equal((await f.request('/api/admin/me', session)).status, 401);
});

test('summary counts real users, retained interactions and UTC foreground daily activity only', async (t) => {
  const f = await fixture(t);
  const a = f.user('alice'),
    b = f.user('bob');
  f.user('demonstration', { demo: 1 });
  f.db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('real-chat', a.id, b.id, Date.now());
  f.db
    .prepare('INSERT INTO matches VALUES(?,?,?,?)')
    .run('demo-chat', 'demo_lucia', 'demonstration', Date.now());
  for (const [id, sender, match] of [
    ['m1', a.id, 'real-chat'],
    ['m2', b.id, 'real-chat'],
    ['m3', 'demo_lucia', 'demo-chat'],
  ])
    f.db
      .prepare('INSERT INTO messages(id,match_id,sender_id,text,created_at) VALUES(?,?,?,?,?)')
      .run(id, match, sender, 'PRIVATE-MESSAGE-CONTENT', Date.now());
  const now = Date.now(),
    today = new Date(now).toISOString().slice(0, 10),
    yesterday = new Date(now - 86400_000).toISOString().slice(0, 10);
  f.db.prepare('INSERT INTO app_activity_daily VALUES(?,?,?,?)').run(a.id, today, now, now);
  f.db
    .prepare('INSERT INTO app_activity_daily VALUES(?,?,?,?)')
    .run(b.id, yesterday, now - 86400_000, now - 86400_000);
  const session = await f.login();
  const result = await f.request('/api/admin/summary?days=7', session);
  assert.equal(result.status, 200);
  assert.equal(result.data.users.total, 2);
  assert.equal(result.data.activity.daily, 1);
  assert.equal(result.data.activity.weekly, 2);
  assert.equal(result.data.interactions.conversations, 1);
  assert.equal(result.data.interactions.messages, 2);
  assert.equal(result.data.interactions.mutual, 1);
  assert.equal(result.data.timeline.length, 7);
  assert.equal(result.data.timeline.at(-1).active, 1);
  assert.ok(!JSON.stringify(result.data).includes('PRIVATE-MESSAGE-CONTENT'));
  assert.equal((await f.request('/api/admin/summary?days=999', session)).status, 400);
});

test('presence deduplicates devices, ignores background, expires and cascades on logout', async (t) => {
  const f = await fixture(t);
  const a = f.user('presence');
  const post = (visible) =>
    f.request('/api/activity/presence', {
      bearer: a.token,
      headers: { Origin: 'https://localhost' },
      body: { visible, screen: 'community', platform: 'android' },
    });
  assert.equal((await post(true)).status, 200);
  const second = hash('second-device');
  f.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(second, a.id, Date.now() + 3_600_000);
  f.db
    .prepare('INSERT INTO app_presence VALUES(?,?,?,?,?,?)')
    .run(second, a.id, Date.now(), 1, 'ios', 'chat');
  const session = await f.login();
  let live = await f.request('/api/admin/live', session);
  assert.equal(live.data.total, 1);
  assert.equal(live.data.sessions, 2);
  await post(false);
  f.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(second);
  live = await f.request('/api/admin/live', session);
  assert.equal(live.data.total, 0);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM app_activity_daily').get().n, 1);
  await post(true);
  f.db.prepare('UPDATE app_presence SET heartbeat_at=?').run(Date.now() - 91_000);
  assert.equal((await f.request('/api/admin/live', session)).data.total, 0);
  assert.equal(
    (
      await f.request('/api/activity/presence', {
        bearer: a.token,
        headers: { Origin: 'https://localhost' },
        body: { visible: true, screen: 'private-chat-id', platform: 'android' },
      })
    ).status,
    400,
  );
});

test('registration stores observed IP and original allowlisted profile, never spoofed country or secrets', async (t) => {
  const f = await fixture(t);
  const created = await f.request('/api/auth/register', {
    headers: {
      Origin: 'https://localhost',
      'User-Agent': 'Fixture browser',
      'X-Forwarded-For': '203.0.113.99',
      'CF-IPCountry': 'CL',
    },
    body: {
      name: 'Signup',
      email: 'signup@example.com',
      password: 'Never-expose-password!',
      birthdate: '1995-02-02',
      gender: 'hombre',
      city: 'Madrid',
      bio: 'Mi presentación original',
      terms: true,
      valuesConsent: true,
    },
  });
  assert.equal(created.status, 201);
  const id = created.data.user.id;
  f.db.prepare("UPDATE users SET bio='Presentación editada' WHERE id=?").run(id);
  const legacy = f.user('legacy');
  const session = await f.login();
  const detail = (await f.request('/api/admin/users/' + id, session)).data;
  assert.equal(detail.registration.ip, '127.0.0.1');
  assert.equal(detail.registration.country, null);
  assert.equal(detail.registration.userAgent, 'Fixture browser');
  assert.equal(detail.registration.originalProfile.bio, 'Mi presentación original');
  assert.equal(detail.profile.bio, 'Presentación editada');
  assert.equal(detail.registration.method, 'email');
  assert.equal(detail.sameRegistrationIpCount, 1);
  assert.equal((await f.request('/api/admin/users?ip=127.0.0.1', session)).data.total, 1);
  assert.equal((await f.request('/api/admin/users?ip=203.0.113.99', session)).data.total, 0);
  assert.equal(detail.profile.password, undefined);
  assert.equal(detail.profile.password_hash, undefined);
  assert.ok(!JSON.stringify(detail).includes('Never-expose-password!'));
  assert.ok(!JSON.stringify(detail).includes('google-secret-'));
  assert.equal((await f.request('/api/admin/users/' + legacy.id, session)).data.registration, null);
  f.db.prepare('UPDATE registration_metadata SET captured_at=?').run(Date.now() - 91 * 86400_000);
  assert.equal((await f.request('/api/admin/users/' + id, session)).data.registration, null);
});

test('registration country is accepted only with explicit trusted-proxy configuration', async (t) => {
  const f = await fixture(t);
  const a = f.user('trusted');
  recordRegistrationMetadata(
    f.db,
    { ip: '203.0.113.8', get: (key) => (key === 'CF-IPCountry' ? 'CL' : 'Agent') },
    a.id,
    'google',
    { trustCloudflareCountry: true },
  );
  const session = await f.login();
  const result = await f.request('/api/admin/users/' + a.id, session);
  assert.equal(result.data.registration.country, 'CL');
  assert.equal(result.data.registration.countrySource, 'cloudflare-trusted-proxy');
  assert.equal(result.data.registration.method, 'google');
});

test('user search is literal and paginated, conversation metadata never contains messages', async (t) => {
  const f = await fixture(t);
  const a = f.user('alpha'),
    b = f.user('beta');
  f.db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('chat', a.id, b.id, Date.now());
  f.db
    .prepare('INSERT INTO messages(id,match_id,sender_id,text,created_at) VALUES(?,?,?,?,?)')
    .run('m', 'chat', a.id, 'PRIVATE-MESSAGE-CONTENT', Date.now());
  f.db.prepare('INSERT INTO conversation_reads VALUES(?,?,?)').run('chat', a.id, Date.now());
  const session = await f.login();
  assert.equal((await f.request('/api/admin/users?q=%25', session)).data.total, 0);
  assert.equal((await f.request('/api/admin/users?q=alpha', session)).data.total, 1);
  assert.equal(
    (await f.request('/api/admin/users?limit=1&offset=1', session)).data.users.length,
    1,
  );
  assert.equal((await f.request('/api/admin/users?limit=999', session)).status, 400);
  const result = await f.request('/api/admin/conversations?user=alpha&state=started', session);
  assert.equal(result.data.total, 1);
  assert.equal(result.data.conversations[0].message_count, 1);
  assert.equal(result.data.conversations[0].messages_a, 1);
  assert.equal(result.data.conversations[0].messages_b, 0);
  assert.equal(result.data.conversations[0].opened_by, 1);
  assert.ok(!JSON.stringify(result.data).includes('PRIVATE-MESSAGE-CONTENT'));
  assert.equal((await f.request('/api/admin/conversations?state=mutual', session)).data.total, 0);
  f.db
    .prepare('INSERT INTO messages(id,match_id,sender_id,text,created_at) VALUES(?,?,?,?,?)')
    .run('m2', 'chat', b.id, 'Another private message', Date.now() + 1);
  const mutual = await f.request('/api/admin/conversations?state=mutual', session);
  assert.equal(mutual.data.total, 1);
  assert.equal(mutual.data.conversations[0].message_count, 2);
  assert.equal(mutual.data.conversations[0].messages_a, 1);
  assert.equal(mutual.data.conversations[0].messages_b, 1);
  assert.equal(mutual.data.conversations[0].senders, 2);
});

test('administrative deletion requires reauthentication and exact ID, cascades data and anonymizes audit', async (t) => {
  const f = await fixture(t);
  const a = f.user('delete-target'),
    b = f.user('remaining');
  f.db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('chat', a.id, b.id, Date.now());
  f.db
    .prepare('INSERT INTO messages(id,match_id,sender_id,text,created_at) VALUES(?,?,?,?,?)')
    .run('msg', 'chat', a.id, 'Private text', Date.now());
  f.db
    .prepare('INSERT INTO app_presence VALUES(?,?,?,?,?,?)')
    .run(a.session, a.id, Date.now(), 1, 'android', 'chat');
  recordRegistrationMetadata(f.db, { ip: '127.0.0.1', get: () => '' }, a.id, 'email');
  const session = await f.login();
  await f.request('/api/admin/users/' + a.id, session);
  const body = { confirmUserId: a.id, reason: 'Perfil automatizado confirmado', password };
  assert.equal(
    (
      await f.request('/api/admin/users/' + a.id, {
        ...session,
        method: 'DELETE',
        body: { ...body, confirmUserId: b.id },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await f.request('/api/admin/users/' + a.id, {
        ...session,
        method: 'DELETE',
        body: { ...body, password: 'incorrect' },
      })
    ).status,
    403,
  );
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM users WHERE id=?').get(a.id).n, 1);
  assert.equal(
    (await f.request('/api/admin/users/' + a.id, { ...session, method: 'DELETE', body })).status,
    200,
  );
  for (const table of ['messages', 'matches', 'registration_metadata', 'app_presence'])
    assert.equal(f.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM sessions WHERE user_id=?').get(a.id).n, 0);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM users WHERE id=?').get(b.id).n, 1);
  assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(), []);
  const audit = (await f.request('/api/admin/audit', session)).data.audit;
  const deleted = audit.find((row) => row.action === 'account_deleted');
  assert.equal(deleted.target_user_id, null);
  assert.equal(deleted.reason, body.reason);
  assert.ok(!JSON.stringify(audit).includes(a.id));
});

test('staff accounts are protected and failed deletions roll back the audit and all data', async (t) => {
  const f = await fixture(t);
  const staff = f.user('protected', { moderation_role: 'admin' });
  const target = f.user('rollback');
  const session = await f.login();
  const remove = (id) =>
    f.request('/api/admin/users/' + id, {
      ...session,
      method: 'DELETE',
      body: { confirmUserId: id, reason: 'Revisión de seguridad', password },
    });
  assert.equal((await remove(staff.id)).status, 403);
  f.db.exec(`CREATE TRIGGER prevent_delete BEFORE DELETE ON users WHEN OLD.id='rollback'
    BEGIN SELECT RAISE(ABORT,'fixture refusal'); END`);
  assert.equal((await remove(target.id)).status, 500);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM users WHERE id=?').get(target.id).n, 1);
  assert.equal(
    f.db.prepare("SELECT count(*) AS n FROM admin_audit WHERE action='account_deleted'").get().n,
    0,
  );
});

test('password changes revoke every admin session and disabled accounts cannot authenticate', async (t) => {
  const f = await fixture(t);
  const session = await f.login(),
    second = await f.login();
  const response = await f.request('/api/admin/password', {
    ...session,
    body: { currentPassword: password, newPassword: 'Replacement-private-key-2026!' },
  });
  assert.equal(response.status, 200);
  assert.equal((await f.request('/api/admin/me', second)).status, 401);
  assert.equal(
    (await f.request('/api/admin/login', { body: { username: 'admin', password } })).status,
    401,
  );
  f.db.prepare('UPDATE admin_accounts SET disabled=1').run();
  assert.equal(
    (
      await f.request('/api/admin/login', {
        body: { username: 'admin', password: 'Replacement-private-key-2026!' },
      })
    ).status,
    401,
  );
});
