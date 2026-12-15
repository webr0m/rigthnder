import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createMessageRateLimiter } from '../server/message-rate.mjs';
import { adminPasswordHash } from '../server/admin-auth.mjs';
import { reportEvidence, REPORT_EVIDENCE_LIFETIME_MS } from '../server/report-evidence.mjs';
import { prunePrivateTelemetry } from '../server/privacy-retention.mjs';

const origin = 'http://localhost:3000';
const password = 'Isolated-admin-fixture-2026!';
const hash = (text) => createHash('sha256').update(text).digest('hex');
function user(db, id) {
  db.prepare(
    `INSERT INTO users(id,email,name,birthdate,gender,city,consent_at,created_at)
    VALUES(?,?,?,?,?,?,?,?)`,
  ).run(
    id,
    id + '@example.invalid',
    id,
    '1990-01-01',
    'otro',
    'Madrid',
    new Date().toISOString(),
    new Date().toISOString(),
  );
  const token = randomUUID();
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token), id, Date.now() + 3600_000);
  return token;
}
async function fixture(t, options = {}) {
  const db = openDatabase(':memory:');
  const tokens = Object.fromEntries(['a', 'b', 'c', 'operator'].map((id) => [id, user(db, id)]));
  db.prepare("UPDATE users SET moderation_role='admin' WHERE id='operator'").run();
  db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('ab', 'a', 'b', Date.now());
  db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('ac', 'a', 'c', Date.now());
  const config = {
    production: false,
    demoEnabled: false,
    registrationProtection: { enabled: false },
    photoModeration: { required: false },
    ...options,
  };
  const server = createApp(db, config).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(
    path,
    { token, body, cookie, csrf, headers = {}, method = body ? 'POST' : 'GET' } = {},
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(csrf ? { 'X-Admin-CSRF': csrf } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  }
  async function login() {
    db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(
      'web-operator',
      'admin',
      await adminPasswordHash(password),
      Date.now(),
    );
    db.prepare("INSERT INTO admin_permissions VALUES('web-operator','owner')").run();
    const logged = await request('/admin/login', {
      body: { username: 'admin', password },
      headers: { Origin: origin },
    });
    assert.equal(logged.status, 200);
    return {
      cookie: logged.headers.get('set-cookie').split(';')[0],
      csrf: logged.data.csrf,
      headers: { Origin: origin },
    };
  }
  function message(id, match, sender, text, kind = 'text', created = 1000) {
    db.prepare(
      'INSERT INTO messages(id,match_id,sender_id,text,kind,created_at) VALUES(?,?,?,?,?,?)',
    ).run(id, match, sender, text, kind, created);
  }
  async function report(body = {}) {
    return request('/reports', {
      token: tokens.a,
      body: { targetId: 'b', reason: 'Acoso o amenazas', ...body },
    });
  }
  return { db, tokens, request, login, message, report, config };
}

test('current and legacy sends share one account budget across conversations and sessions', async (t) => {
  const f = await fixture(t);
  const secondToken = randomUUID();
  f.db
    .prepare('INSERT INTO sessions VALUES(?,?,?)')
    .run(hash(secondToken), 'a', Date.now() + 3600_000);
  for (let i = 0; i < 30; i++) {
    const route = i % 2 ? '/matches/ab/messages' : '/conversations/ac/messages';
    const sent = await f.request(route, {
      token: i % 2 ? secondToken : f.tokens.a,
      body: { text: 'Mensaje ' + i },
    });
    assert.equal(sent.status, 201);
  }
  for (const route of ['/matches/ab/messages', '/conversations/ac/messages']) {
    const limited = await f.request(route, {
      token: f.tokens.a,
      body: { text: 'Sobre el límite' },
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.data.code, 'MESSAGE_RATE_LIMITED');
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
  }
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM messages WHERE sender_id='a'").get().n, 30);
  assert.equal(
    (
      await f.request('/matches/ab/messages', {
        token: f.tokens.b,
        body: { text: 'Presupuesto independiente' },
      })
    ).status,
    201,
  );
});

test('parallel sends cannot exceed the shared allowance; invalid or unauthorized sends do not consume it', async (t) => {
  const f = await fixture(t);
  assert.equal(
    (await f.request('/matches/ab/messages', { token: f.tokens.a, body: { text: '' } })).status,
    400,
  );
  assert.equal(
    (
      await f.request('/conversations/ab/messages', {
        token: f.tokens.c,
        body: { text: 'Sin acceso' },
      })
    ).status,
    404,
  );
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM message_send_attempts').get().n, 0);
  const sent = await Promise.all(
    Array.from({ length: 31 }, (_, i) =>
      f.request(i % 2 ? '/matches/ab/messages' : '/conversations/ab/messages', {
        token: f.tokens.a,
        body: { text: 'Paralelo ' + i },
      }),
    ),
  );
  assert.equal(sent.filter((r) => r.status === 201).length, 30);
  assert.equal(sent.filter((r) => r.status === 429).length, 1);
});

test('rolling budget expires at the boundary and a refusal leaves no open transaction', () => {
  const db = openDatabase(':memory:');
  try {
    user(db, 'fixture');
    let now = 1_000_000;
    const consume = createMessageRateLimiter(db, { now: () => now });
    for (let i = 0; i < 30; i++) consume('fixture');
    now += 59_999;
    assert.throws(() => consume('fixture'), { status: 429, retryAfter: 1 });
    db.exec('BEGIN IMMEDIATE; ROLLBACK');
    now++;
    consume('fixture');
    assert.equal(db.prepare('SELECT count(*) AS n FROM message_send_attempts').get().n, 1);
  } finally {
    db.close();
  }
});

test('additive migration preserves accounts/chat and the message allowance survives reopening SQLite', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-chat-safety-'));
  const filename = join(directory, 'fixture.sqlite');
  let db;
  try {
    db = openDatabase(filename);
    user(db, 'a');
    user(db, 'b');
    db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('ab', 'a', 'b', Date.now());
    db.prepare('INSERT INTO messages(id,match_id,sender_id,text,created_at) VALUES(?,?,?,?,?)').run(
      'original',
      'ab',
      'a',
      'Texto que no debe cambiar',
      Date.now(),
    );
    // Simulates the schema before this delivery, only inside a disposable fixture.
    db.exec('DROP TABLE report_evidence; DROP TABLE message_send_attempts');
    const snapshot = () =>
      JSON.stringify(
        ['users', 'sessions', 'matches', 'messages'].map((table) =>
          db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(),
        ),
      );
    const original = snapshot();
    db.close();
    db = openDatabase(filename);
    assert.equal(snapshot(), original);
    for (let i = 0; i < 30; i++) createMessageRateLimiter(db)('a');
    db.close();
    db = openDatabase(filename);
    createApp(db, { production: false, photoModeration: { required: false } });
    assert.throws(() => createMessageRateLimiter(db)('a'), { status: 429 });
    assert.equal(snapshot(), original);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    try {
      db?.close();
    } catch {}
    await rm(directory, { recursive: true, force: true });
  }
});

test('report and block retain only the last 50 messages of that pair, not media payloads or unrelated chats', async (t) => {
  const f = await fixture(t);
  for (let i = 0; i < 60; i++)
    f.message(
      'm' + i,
      'ab',
      i % 2 ? 'b' : 'a',
      i >= 58 ? 'private-media-' + i : 'Evidence text ' + i,
      i === 58 ? 'image' : i === 59 ? 'audio' : 'text',
    );
  f.message('unrelated', 'ac', 'c', 'Unrelated private conversation');
  assert.equal((await f.report({ alsoBlock: true })).status, 201);
  const reportId = f.db.prepare('SELECT id FROM reports').get().id;
  const evidence = reportEvidence(f.db, reportId);
  assert.equal(evidence.totalMessages, 60);
  assert.equal(evidence.messages.length, 50);
  assert.equal(evidence.messages[0].id, 'm10');
  assert.equal(evidence.messages[49].id, 'm59');
  assert.equal(evidence.messages[0].side, 'reporter');
  assert.equal(evidence.messages[1].side, 'reported');
  assert.equal(evidence.messages[48].encodedLength, 'private-media-58'.length);
  assert.equal(evidence.messages[49].text, undefined);
  assert.ok(!JSON.stringify(evidence).includes('private-media-'));
  assert.ok(!JSON.stringify(evidence).includes('Unrelated'));
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM messages WHERE match_id='ab'").get().n, 0);
  for (const token of [f.tokens.a, f.tokens.b])
    for (const route of ['/matches/ab/messages', '/conversations/ab'])
      assert.equal((await f.request(route, { token })).status, 404);
  const exported = (await f.request('/me/export', { token: f.tokens.a })).data.reportedEvidence;
  assert.equal(exported.length, 1);
  assert.equal(exported[0].ownMessages.length, 25);
  assert.ok(exported[0].ownMessages.every((m) => m.side === 'reporter'));
  assert.deepEqual(
    (await f.request('/me/export', { token: f.tokens.b })).data.reportedEvidence,
    [],
  );
  assert.equal((await f.request('/conversations/ac', { token: f.tokens.a })).status, 200);
});

test('evidence is only disclosed by web admin explicit CSRF-protected access, audited without chat text', async (t) => {
  const f = await fixture(t);
  f.message('private', 'ab', 'b', 'Private reported text');
  assert.equal((await f.report()).status, 201);
  const id = f.db.prepare('SELECT id FROM reports').get().id;
  const path = '/admin/reports/' + id + '/evidence';
  const session = await f.login();
  for (const token of [f.tokens.a, f.tokens.b, f.tokens.c, f.tokens.operator]) {
    assert.equal(
      (await f.request(path, { token, body: {}, headers: { Origin: origin } })).status,
      401,
    );
    assert.equal(
      (await f.request('/admin/reports', { token, headers: { Origin: origin } })).status,
      401,
    );
  }
  assert.equal(
    (await f.request('/moderation/reports/' + id + '/evidence', { token: f.tokens.operator }))
      .status,
    404,
  );
  assert.equal(
    (await f.request(path, { cookie: session.cookie, body: {}, headers: session.headers })).status,
    403,
  );
  for (const headers of [
    { Origin: 'https://localhost' },
    { Origin: 'https://evil.example' },
    { Origin: origin, 'Sec-Fetch-Site': 'cross-site' },
  ])
    assert.equal((await f.request(path, { ...session, body: {}, headers })).status, 403);
  assert.equal(
    f.db.prepare("SELECT count(*) AS n FROM admin_audit WHERE action='report_evidence_view'").get()
      .n,
    0,
  );
  const list = await f.request('/admin/reports', session);
  assert.equal(list.data.reports[0].has_evidence, 1);
  assert.ok(!JSON.stringify(list.data).includes('Private reported text'));
  const detail = await f.request(path, { ...session, body: {} });
  assert.equal(detail.status, 200);
  assert.equal(detail.headers.get('cache-control'), 'no-store');
  assert.equal(detail.data.evidence.messages[0].text, 'Private reported text');
  const audit = f.db.prepare("SELECT * FROM admin_audit WHERE action='report_evidence_view'").all();
  assert.equal(audit.length, 1);
  assert.equal(audit[0].admin_id, 'web-operator');
  assert.ok(audit[0].reason.includes(id));
  assert.ok(!JSON.stringify(audit).includes('Private reported text'));
  assert.equal(
    (await f.request('/admin/reports/missing/evidence', { ...session, body: {} })).status,
    404,
  );
  assert.equal((await f.request('/admin/reports?offset=-1', session)).status, 400);
  assert.equal((await f.request('/admin/reports?status=all&limit=1', session)).data.total, 1);
});

test('opting out and blocking without reporting never create conversation evidence', async (t) => {
  const f = await fixture(t);
  f.message('private', 'ab', 'b', 'Do not retain');
  assert.equal((await f.report({ includeConversation: false, alsoBlock: true })).status, 201);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 0);
  assert.equal(
    (await f.request('/blocks', { token: f.tokens.a, body: { targetId: 'c' } })).status,
    201,
  );
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 0);
  assert.equal((await f.report({ includeConversation: 'yes' })).status, 400);
});

test('expired evidence is inaccessible before periodic cleanup and then physically removed', async (t) => {
  const f = await fixture(t);
  f.message('private', 'ab', 'b', 'Temporary report text');
  await f.report();
  const row = f.db.prepare('SELECT * FROM report_evidence').get();
  assert.equal(row.expires_at - row.captured_at, REPORT_EVIDENCE_LIFETIME_MS);
  assert.equal(reportEvidence(f.db, row.report_id, row.expires_at), null);
  f.db.prepare('UPDATE report_evidence SET expires_at=?').run(Date.now() - 1);
  const session = await f.login();
  const evidence = await f.request('/admin/reports/' + row.report_id + '/evidence', {
    ...session,
    body: {},
  });
  assert.equal(evidence.data.evidence, null);
  assert.deepEqual(
    (await f.request('/me/export', { token: f.tokens.a })).data.reportedEvidence,
    [],
  );
  prunePrivateTelemetry(f.db);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 0);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM reports').get().n, 1);
});

test('deleting either participant cascades retained evidence and message budgets', async (t) => {
  for (const id of ['a', 'b'])
    await t.test(id, async (t) => {
      const f = await fixture(t);
      f.message('private', 'ab', 'b', 'Delete with either account');
      await f.report({ alsoBlock: true });
      createMessageRateLimiter(f.db)(id);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 1);
      assert.equal((await f.request('/me', { token: f.tokens[id], method: 'DELETE' })).status, 200);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 0);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM message_send_attempts').get().n, 0);
    });
});

test('failed simultaneous block rolls back report, evidence and removal of messages', async (t) => {
  const f = await fixture(t);
  f.message('private', 'ab', 'b', 'Keep the original on rollback');
  f.db.exec(`CREATE TRIGGER refuse_fixture_block BEFORE INSERT ON blocks
    BEGIN SELECT RAISE(ABORT,'isolated fixture refusal'); END`);
  assert.equal((await f.report({ alsoBlock: true })).status, 500);
  for (const table of ['reports', 'report_evidence', 'blocks'])
    assert.equal(f.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0);
  assert.equal(
    f.db.prepare("SELECT text FROM messages WHERE id='private'").get().text,
    'Keep the original on rollback',
  );
});

test('a pending asynchronous photo check reserves its slot before legacy sends are accepted', async (t) => {
  let release;
  let started;
  const paused = new Promise((resolve) => {
    release = resolve;
  });
  const checking = new Promise((resolve) => {
    started = resolve;
  });
  const f = await fixture(t, {
    photoModeration: {
      required: true,
      url: 'http://127.0.0.1:8181/v1/moderate',
      token: 'private-fixture-token-'.repeat(3),
      fetch: async (_url, options) => {
        started();
        await paused;
        const body = JSON.parse(options.body);
        return Response.json({
          policy: body.policy,
          results: body.photos.map((photo) => ({ id: photo.id, verdict: 'approved' })),
        });
      },
    },
  });
  for (let i = 0; i < 29; i++) createMessageRateLimiter(f.db)('a');
  const image =
    'data:image/jpeg;base64,' +
    readFileSync(new URL('../public/photos/cafe.jpg', import.meta.url)).toString('base64');
  const sending = f.request('/conversations/ab/messages', {
    token: f.tokens.a,
    body: { kind: 'image', text: image },
  });
  try {
    await checking;
    const legacy = await f.request('/matches/ab/messages', {
      token: f.tokens.a,
      body: { text: 'While checking photo' },
    });
    assert.equal(legacy.status, 429);
  } finally {
    release();
  }
  assert.equal((await sending).status, 201);
});
