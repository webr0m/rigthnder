import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { adminPasswordHash } from '../server/admin-auth.mjs';
import { base32Encode, base32Decode, totpAt } from '../server/admin-mfa.mjs';
import { prunePrivateTelemetry } from '../server/privacy-retention.mjs';
import { captureReportEvidence } from '../server/report-evidence.mjs';

const password = 'Admin-isolated-security-2026!';
const origin = 'http://localhost:3000';
const sessionOf = (response) => ({
  cookie: response.headers.get('set-cookie')?.split(';')[0],
  csrf: (response.data.session || response.data).csrf,
});

async function fixture(t) {
  const db = openDatabase(':memory:');
  const key = randomBytes(32);
  let time = Date.now();
  const servers = [];
  const digest = await adminPasswordHash(password);
  function account(id, role = 'owner') {
    db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(id, id, digest, Date.now());
    if (role) db.prepare('INSERT INTO admin_permissions VALUES(?,?)').run(id, role);
  }
  account('operator');
  async function serverWith(security = { key }) {
    const app = createApp(db, {
      production: false,
      demoEnabled: false,
      photoModeration: { required: false },
      adminSecurity: { ...security, now: () => time },
    });
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    servers.push({ server, app });
    const base = `http://127.0.0.1:${server.address().port}/api/admin`;
    return async (
      path,
      { cookie, csrf, body, method = body ? 'POST' : 'GET', headers = {} } = {},
    ) => {
      const response = await fetch(base + path, {
        method,
        headers: {
          Origin: origin,
          ...(cookie ? { Cookie: cookie } : {}),
          ...(csrf ? { 'X-Admin-CSRF': csrf } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return { status: response.status, headers: response.headers, data: await response.json() };
    };
  }
  const request = await serverWith();
  t.after(async () => {
    for (const { server, app } of servers) {
      await app.locals.push.close();
      await new Promise((resolve) => server.close(resolve));
    }
    db.close();
  });
  const login = (username = 'operator', code = '', customPassword = password) =>
    request('/login', { body: { username, password: customPassword, code } });
  async function session(username = 'operator') {
    const response = await login(username);
    assert.equal(response.status, 200);
    return sessionOf(response);
  }
  async function enroll(current) {
    const previous = current || (await session());
    const setup = await request('/mfa/setup', { ...previous, body: { password } });
    assert.equal(setup.status, 200);
    const secret = base32Decode(setup.data.secret);
    const enabled = await request('/mfa/enable', {
      ...previous,
      body: { password, code: totpAt(secret, time) },
    });
    assert.equal(enabled.status, 200);
    return {
      secret,
      setup: setup.data,
      previous,
      session: sessionOf(enabled),
      codes: enabled.data.recoveryCodes,
    };
  }
  return {
    db,
    key,
    request,
    account,
    login,
    session,
    enroll,
    serverWith,
    now: () => time,
    advance: (ms = 30_000) => {
      time += ms;
    },
  };
}

test('TOTP uses RFC 6238 SHA-1 vectors and lossless strict Base32 encoding', () => {
  const secret = Buffer.from('12345678901234567890');
  const vectors = [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ];
  for (const [seconds, expected] of vectors)
    assert.equal(totpAt(secret, seconds * 1000, 8), expected);
  assert.deepEqual(base32Decode(base32Encode(secret)), secret);
  assert.throws(() => base32Decode('0'.repeat(32)));
});

test('preparation requires password and CSRF, expires, is session-bound and does not yet activate MFA', async (t) => {
  const f = await fixture(t);
  const current = await f.session();
  assert.equal((await f.request('/mfa/setup', { body: { password } })).status, 401);
  assert.equal(
    (await f.request('/mfa/setup', { cookie: current.cookie, body: { password } })).status,
    403,
  );
  assert.equal(
    (await f.request('/mfa/setup', { ...current, body: { password: 'wrong' } })).status,
    403,
  );
  assert.equal(
    (
      await f.request('/mfa/setup', {
        ...current,
        body: { password },
        headers: { Origin: 'https://localhost' },
      })
    ).status,
    403,
  );
  const setup = await f.request('/mfa/setup', { ...current, body: { password } });
  assert.equal(setup.status, 200);
  assert.match(setup.data.secret, /^[A-Z2-7]{32}$/);
  assert.equal(new URL(setup.data.uri).protocol, 'otpauth:');
  assert.equal(setup.headers.get('cache-control'), 'no-store');
  assert.equal((await f.request('/mfa/status', current)).data.enabled, false);
  const another = await f.session();
  const code = totpAt(base32Decode(setup.data.secret), f.now());
  assert.equal(
    (await f.request('/mfa/enable', { ...another, body: { password, code } })).status,
    409,
  );
  f.advance(10 * 60_000 + 1);
  assert.equal(
    (await f.request('/mfa/enable', { ...current, body: { password, code } })).status,
    409,
  );
  prunePrivateTelemetry(f.db, f.now());
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_mfa_pending').get().n, 0);
  assert.equal((await f.login()).status, 200);
});

test('activation encrypts the seed, hashes recovery codes and revokes all prior password-only sessions', async (t) => {
  const f = await fixture(t);
  const first = await f.session();
  const another = await f.session();
  const enabled = await f.enroll(first);
  assert.equal(enabled.codes.length, 8);
  assert.equal(new Set(enabled.codes).size, 8);
  assert.equal((await f.request('/me', first)).status, 401);
  assert.equal((await f.request('/me', another)).status, 401);
  const me = await f.request('/me', enabled.session);
  assert.equal(me.data.mfaEnabled, true);
  assert.equal(me.data.role, 'owner');
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_sessions').get().n, 1);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_session_factors').get().n, 1);
  assert.notEqual(enabled.session.csrf, first.csrf);
  const dump = JSON.stringify(
    ['admin_mfa', 'admin_mfa_pending', 'admin_recovery_codes', 'admin_audit'].map((table) =>
      f.db.prepare(`SELECT * FROM ${table}`).all(),
    ),
  );
  assert.ok(!dump.includes(enabled.setup.secret));
  for (const code of enabled.codes) assert.ok(!dump.includes(code));
  assert.ok(!JSON.stringify(me.data).includes(enabled.setup.secret));
  assert.equal((await f.request('/mfa/status', enabled.session)).data.recoveryCodesRemaining, 8);
  assert.equal(
    (await f.request('/mfa/setup', { ...enabled.session, body: { password } })).status,
    409,
  );
});

test('password-only logins and replayed codes fail; an enrolled session cannot be forged without its factor marker', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  const missing = await f.login();
  assert.equal(missing.status, 401);
  assert.equal(missing.data.code, 'ADMIN_MFA_REQUIRED');
  assert.equal(missing.headers.get('set-cookie'), null);
  assert.equal((await f.login('operator', totpAt(enabled.secret, f.now()))).status, 401);
  f.advance();
  const login = await f.login('operator', totpAt(enabled.secret, f.now()));
  assert.equal(login.status, 200);
  assert.equal(login.data.mfaEnabled, true);
  assert.equal((await f.request('/me', sessionOf(login))).status, 200);
  f.db.exec('DELETE FROM admin_session_factors');
  assert.equal((await f.request('/summary', sessionOf(login))).status, 401);
  assert.equal((await f.request('/mfa/status', enabled.session)).status, 401);
});

test('a TOTP is consumed atomically across simultaneous logins and rejects older windows', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  f.advance();
  const code = totpAt(enabled.secret, f.now());
  const results = await Promise.all([f.login('operator', code), f.login('operator', code)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
  f.advance();
  assert.equal((await f.login('operator', totpAt(enabled.secret, f.now() + 30_000))).status, 200);
  assert.equal((await f.login('operator', totpAt(enabled.secret, f.now()))).status, 401);
});

test('recovery requires the password, is single-use and rotates with revocation of other sessions', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  assert.equal((await f.login('operator', enabled.codes[0], 'wrong-password')).status, 401);
  assert.equal((await f.request('/mfa/status', enabled.session)).data.recoveryCodesRemaining, 8);
  const recovered = await f.login('operator', enabled.codes[0]);
  assert.equal(recovered.status, 200);
  assert.equal((await f.login('operator', enabled.codes[0])).status, 401);
  assert.equal(
    (await f.request('/mfa/status', sessionOf(recovered))).data.recoveryCodesRemaining,
    7,
  );
  const rotated = await f.request('/mfa/recovery', {
    ...sessionOf(recovered),
    body: { password, code: enabled.codes[1] },
  });
  assert.equal(rotated.status, 200);
  assert.equal(rotated.data.recoveryCodes.length, 8);
  assert.equal((await f.request('/me', enabled.session)).status, 401);
  assert.equal((await f.request('/me', sessionOf(recovered))).status, 401);
  assert.equal((await f.request('/me', sessionOf(rotated))).status, 200);
  assert.equal((await f.login('operator', enabled.codes[2])).status, 401);
  assert.equal((await f.login('operator', rotated.data.recoveryCodes[0])).status, 200);
  assert.equal(
    f.db.prepare("SELECT count(*) AS n FROM admin_audit WHERE action='mfa_recovery_used'").get().n,
    3,
  );
});

test('missing or different encryption keys fail closed without spending recovery codes', async (t) => {
  for (const key of [Buffer.alloc(1), randomBytes(32)])
    await t.test(key.length === 1 ? 'missing' : 'changed', async (t) => {
      const f = await fixture(t);
      const enabled = await f.enroll();
      const request = await f.serverWith({ key });
      assert.equal((await request('/mfa/status', enabled.session)).data.available, false);
      const response = await request('/login', {
        body: { username: 'operator', password, code: enabled.codes[0] },
      });
      assert.equal(response.status, 503);
      assert.equal(response.headers.get('set-cookie'), null);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_recovery_codes').get().n, 8);
      assert.equal((await f.login('operator', enabled.codes[0])).status, 200);
    });
});

test('encryption binds the seed to its own administrator and setup without a key never locks out an unenrolled account', async (t) => {
  const f = await fixture(t);
  const noKey = await f.serverWith({ key: Buffer.alloc(1) });
  const original = await f.session();
  assert.equal((await noKey('/mfa/setup', { ...original, body: { password } })).status, 503);
  assert.equal((await noKey('/login', { body: { username: 'operator', password } })).status, 200);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_mfa').get().n, 0);
  const first = await f.enroll(original);
  f.account('another');
  const second = await f.enroll(await f.session('another'));
  f.db
    .prepare(
      `UPDATE admin_mfa SET secret_ciphertext=
    (SELECT secret_ciphertext FROM admin_mfa WHERE admin_id='another') WHERE admin_id='operator'`,
    )
    .run();
  assert.equal((await f.login('operator', first.codes[0])).status, 503);
  f.advance();
  assert.equal((await f.login('another', totpAt(second.secret, f.now()))).status, 200);
});

test('invalid enrollment codes never activate MFA and logout removes staged secrets', async (t) => {
  const f = await fixture(t);
  const current = await f.session();
  const setup = await f.request('/mfa/setup', { ...current, body: { password } });
  assert.equal(setup.status, 200);
  assert.equal(
    (await f.request('/mfa/enable', { ...current, body: { password, code: 'invalid' } })).status,
    403,
  );
  assert.equal((await f.request('/mfa/status', current)).data.enabled, false);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_recovery_codes').get().n, 0);
  assert.equal((await f.request('/logout', { ...current, body: {} })).status, 200);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_mfa_pending').get().n, 0);
});

test('persistent per-account limits protect login codes and sensitive proofs across server instances', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  for (let i = 0; i < 5; i++) assert.equal((await f.login('operator', 'not-a-code')).status, 401);
  assert.equal((await f.login('operator', enabled.codes[0])).status, 429);
  const another = await f.serverWith({ key: f.key });
  assert.equal(
    (
      await another('/login', {
        body: { username: 'operator', password, code: enabled.codes[0] },
      })
    ).status,
    429,
  );
  for (let i = 0; i < 5; i++)
    assert.equal(
      (
        await f.request('/mfa/disable', {
          ...enabled.session,
          body: { password, code: 'not-a-code' },
        })
      ).status,
      403,
    );
  const limited = await another('/mfa/disable', {
    ...enabled.session,
    body: { password, code: enabled.codes[0] },
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '900');
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_recovery_codes').get().n, 8);
});

test('password changes and account deletion require a fresh factor once enrolled', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  f.db
    .prepare(
      `INSERT INTO users(id,name,birthdate,gender,city,consent_at,created_at)
    VALUES('delete-fixture','Fixture','1990-01-01','otro','Madrid',?,?)`,
    )
    .run(new Date().toISOString(), new Date().toISOString());
  const deletion = { confirmUserId: 'delete-fixture', reason: 'Isolated safety fixture', password };
  assert.equal(
    (
      await f.request('/users/delete-fixture', {
        ...enabled.session,
        method: 'DELETE',
        body: deletion,
      })
    ).status,
    403,
  );
  const deleted = await f.request('/users/delete-fixture', {
    ...enabled.session,
    method: 'DELETE',
    body: { ...deletion, code: enabled.codes[0] },
  });
  assert.equal(deleted.status, 200);
  assert.equal(f.db.prepare("SELECT id FROM users WHERE id='delete-fixture'").get(), undefined);
  const replacement = 'Replaced-admin-password-2026!';
  assert.equal(
    (
      await f.request('/password', {
        ...enabled.session,
        body: { currentPassword: password, newPassword: replacement },
      })
    ).status,
    403,
  );
  const changed = await f.request('/password', {
    ...enabled.session,
    body: { currentPassword: password, newPassword: replacement, code: enabled.codes[1] },
  });
  assert.equal(changed.status, 200);
  assert.equal((await f.request('/me', enabled.session)).status, 401);
  assert.equal((await f.login('operator', enabled.codes[2])).status, 401);
  assert.equal((await f.login('operator', enabled.codes[2], replacement)).status, 200);
});

test('failed security changes roll back factor consumption, codes, sessions and the audit', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  f.db.exec(`CREATE TRIGGER refuse_fixture_mfa_audit BEFORE INSERT ON admin_audit
    WHEN NEW.action='mfa_disable' BEGIN SELECT RAISE(ABORT,'isolated security refusal'); END`);
  assert.equal(
    (
      await f.request('/mfa/disable', {
        ...enabled.session,
        body: { password, code: enabled.codes[0] },
      })
    ).status,
    500,
  );
  assert.equal((await f.request('/me', enabled.session)).status, 200);
  assert.equal((await f.request('/mfa/status', enabled.session)).data.recoveryCodesRemaining, 8);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_mfa').get().n, 1);
  f.db.exec('DROP TRIGGER refuse_fixture_mfa_audit');
  const disabled = await f.request('/mfa/disable', {
    ...enabled.session,
    body: { password, code: enabled.codes[0] },
  });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.data.session.mfaEnabled, false);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_mfa').get().n, 0);
  assert.equal((await f.request('/me', enabled.session)).status, 401);
  assert.equal((await f.login()).status, 200);
});

test('a target becoming staff before the deletion transaction remains protected without spending its factor', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  f.db
    .prepare(
      `INSERT INTO users(id,name,birthdate,gender,city,consent_at,created_at)
    VALUES('race-fixture','Fixture','1990-01-01','otro','Madrid',?,?)`,
    )
    .run(new Date().toISOString(), new Date().toISOString());
  const original = f.db.exec.bind(f.db);
  let promoted = false;
  // Simulate another operator committing a role change just before acquiring
  // the deletion write lock, only inside this isolated database.
  f.db.exec = (sql) => {
    if (sql === 'BEGIN IMMEDIATE' && !promoted) {
      original("UPDATE users SET moderation_role='admin' WHERE id='race-fixture'");
      promoted = true;
    }
    return original(sql);
  };
  try {
    const response = await f.request('/users/race-fixture', {
      ...enabled.session,
      method: 'DELETE',
      body: {
        confirmUserId: 'race-fixture',
        reason: 'Isolated race test',
        password,
        code: enabled.codes[0],
      },
    });
    assert.equal(response.status, 403);
    assert.equal(
      f.db.prepare("SELECT moderation_role FROM users WHERE id='race-fixture'").get()
        .moderation_role,
      'admin',
    );
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM admin_recovery_codes').get().n, 8);
    assert.equal(
      f.db.prepare("SELECT count(*) AS n FROM admin_audit WHERE action='account_deleted'").get().n,
      0,
    );
  } finally {
    f.db.exec = original;
  }
});

test('permission roles are enforced for direct APIs, not just navigation; missing roles stay minimal', async (t) => {
  const f = await fixture(t);
  f.account('analyst', 'analyst');
  f.account('support', 'support');
  f.account('unassigned', null);
  for (const username of ['analyst', 'unassigned']) {
    const login = await f.login(username);
    const current = sessionOf(login);
    assert.equal(login.data.role, 'analyst');
    assert.deepEqual(login.data.permissions, ['summary']);
    assert.equal((await f.request('/summary', current)).status, 200);
    for (const path of [
      '/live',
      '/users',
      '/users/missing',
      '/conversations',
      '/reports',
      '/audit',
    ])
      assert.equal((await f.request(path, current)).status, 403);
    assert.equal(
      (await f.request('/reports/missing/evidence', { ...current, body: {} })).status,
      403,
    );
    assert.equal(
      (await f.request('/users/missing', { ...current, method: 'DELETE', body: {} })).status,
      403,
    );
    assert.equal((await f.request('/mfa/status', current)).status, 200);
  }
  const support = await f.session('support');
  for (const path of ['/live', '/users', '/conversations', '/reports'])
    assert.equal((await f.request(path, support)).status, 200);
  assert.equal((await f.request('/audit', support)).status, 403);
  assert.equal(
    (await f.request('/users/missing', { ...support, method: 'DELETE', body: {} })).status,
    403,
  );
  assert.equal(
    (await f.request('/reports/missing/evidence', { ...support, body: {} })).status,
    404,
  );
});

test('enrolled administrators must reauthenticate before viewing report text evidence', async (t) => {
  const f = await fixture(t);
  const enabled = await f.enroll();
  for (const id of ['reporter', 'reported'])
    f.db
      .prepare(
        `INSERT INTO users(id,name,birthdate,gender,city,consent_at,created_at)
      VALUES(?,?,'1990-01-01','otro','Madrid',?,?)`,
      )
      .run(id, id, new Date().toISOString(), new Date().toISOString());
  f.db
    .prepare('INSERT INTO matches VALUES(?,?,?,?)')
    .run('evidence-chat', 'reported', 'reporter', Date.now());
  f.db
    .prepare('INSERT INTO messages(id,match_id,sender_id,text,created_at) VALUES(?,?,?,?,?)')
    .run(
      'evidence-message',
      'evidence-chat',
      'reporter',
      'Isolated confidential evidence',
      Date.now(),
    );
  f.db
    .prepare('INSERT INTO reports(id,user_id,target_id,reason,created_at) VALUES(?,?,?,?,?)')
    .run('evidence-report', 'reporter', 'reported', 'Otro', Date.now());
  captureReportEvidence(f.db, {
    reportId: 'evidence-report',
    reporterId: 'reporter',
    targetId: 'reported',
  });
  const path = '/reports/evidence-report/evidence';
  assert.equal((await f.request(path, { ...enabled.session, body: {} })).status, 403);
  assert.equal((await f.request(path, { ...enabled.session, body: { password } })).status, 403);
  const viewed = await f.request(path, {
    ...enabled.session,
    body: { password, code: enabled.codes[0] },
  });
  assert.equal(viewed.status, 200);
  assert.equal(viewed.data.evidence.messages[0].text, 'Isolated confidential evidence');
  assert.equal(
    (
      await f.request(path, {
        ...enabled.session,
        body: { password, code: enabled.codes[0] },
      })
    ).status,
    403,
  );
  assert.equal(
    f.db.prepare("SELECT count(*) AS n FROM admin_audit WHERE action='report_evidence_view'").get()
      .n,
    1,
  );
});

test('migration preserves legacy administrators once and cannot promote later unassigned accounts on reopen', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-admin-role-migration-'));
  let db;
  try {
    const filename = join(directory, 'fixture.sqlite');
    db = openDatabase(filename);
    const digest = await adminPasswordHash(password);
    db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(
      'old',
      'old',
      digest,
      Date.now(),
    );
    db.exec("DELETE FROM admin_security_migrations WHERE name='roles-v1'");
    const before = JSON.stringify(db.prepare('SELECT * FROM admin_accounts').all());
    db.close();
    db = openDatabase(filename);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM admin_accounts').all()), before);
    assert.equal(
      db.prepare("SELECT role FROM admin_permissions WHERE admin_id='old'").get().role,
      'owner',
    );
    db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(
      'later',
      'later',
      digest,
      Date.now(),
    );
    db.close();
    db = openDatabase(filename);
    assert.equal(
      db.prepare("SELECT role FROM admin_permissions WHERE admin_id='later'").get(),
      undefined,
    );
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    try {
      db?.close();
    } catch {}
    await rm(directory, { recursive: true, force: true });
  }
});

test('CLI provisions a private encryption key and changes roles/MFA only through explicit audited commands', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-admin-security-cli-'));
  let db;
  try {
    const filename = join(directory, 'fixture.sqlite');
    const keyFile = join(directory, 'private', 'mfa.key');
    const credentials = join(directory, 'private', 'credentials.txt');
    db = openDatabase(filename);
    db.close();
    const cli = (args, extra = {}) =>
      spawnSync(process.execPath, [resolve('scripts/admin.mjs'), ...args], {
        encoding: 'utf8',
        env: {
          ...process.env,
          DATABASE_PATH: filename,
          ADMIN_MFA_KEY_FILE: keyFile,
          ADMIN_CREDENTIALS_FILE: credentials,
          ...extra,
        },
      });
    const madeKey = cli(['mfa-key']);
    assert.equal(madeKey.status, 0, madeKey.stderr);
    const secretKey = (await readFile(keyFile, 'utf8')).trim();
    assert.equal(Buffer.from(secretKey, 'base64').length, 32);
    assert.ok(!madeKey.stdout.includes(secretKey));
    assert.notEqual(cli(['mfa-key']).status, 0);
    assert.notEqual(
      cli(['mfa-key'], { ADMIN_MFA_KEY_FILE: resolve('.qa/must-not-store-mfa.key') }).status,
      0,
    );
    assert.equal(cli(['create', 'operator']).status, 0);
    db = openDatabase(filename);
    const id = db.prepare("SELECT id FROM admin_accounts WHERE username='operator'").get().id;
    assert.equal(
      db.prepare('SELECT role FROM admin_permissions WHERE admin_id=?').get(id).role,
      'owner',
    );
    db.prepare('INSERT INTO admin_mfa VALUES(?,?,?,?,?)').run(
      id,
      'fixture-encrypted-data',
      Date.now(),
      1,
      'version',
    );
    db.prepare('INSERT INTO admin_sessions VALUES(?,?,?,?,?)').run(
      'session',
      id,
      Date.now(),
      Date.now(),
      Date.now() + 60000,
    );
    db.close();
    assert.equal(
      cli(['reset', 'operator'], {
        ADMIN_CREDENTIALS_FILE: join(directory, 'private', 'reset.txt'),
      }).status,
      0,
    );
    db = openDatabase(filename);
    assert.equal(db.prepare('SELECT count(*) AS n FROM admin_mfa').get().n, 1); // password reset never bypasses MFA
    db.close();
    assert.notEqual(cli(['reset-mfa', 'operator']).status, 0);
    assert.equal(cli(['role', 'operator', 'support']).status, 0);
    assert.equal(cli(['reset-mfa', 'operator', 'CONFIRMAR-2FA']).status, 0);
    db = openDatabase(filename);
    assert.equal(
      db.prepare('SELECT role FROM admin_permissions WHERE admin_id=?').get(id).role,
      'support',
    );
    assert.equal(db.prepare('SELECT count(*) AS n FROM admin_mfa').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM admin_sessions').get().n, 0);
    assert.ok(db.prepare("SELECT 1 FROM admin_audit WHERE action='mfa_reset_cli'").get());
    assert.ok(db.prepare("SELECT 1 FROM admin_audit WHERE action='role_changed_cli'").get());
  } finally {
    try {
      db?.close();
    } catch {}
    await rm(directory, { recursive: true, force: true });
  }
});
