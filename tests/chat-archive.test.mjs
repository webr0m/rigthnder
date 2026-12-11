import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';

test('chat archive is private, persistent, silent and recovers on incoming messages even with equal timestamps', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'onlyfachos-archive-')),
    file = join(directory, 'data.sqlite');
  let db = openDatabase(file),
    app = createApp(db, { demoEnabled: true }),
    server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((r) => server.close(r));
    await app.locals.push.close();
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  let base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, token, body, method = body ? 'POST' : 'GET') {
    const r = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body && JSON.stringify(body),
    });
    return { status: r.status, data: await r.json() };
  }
  async function account(name) {
    const r = await request('/auth/register', null, {
      name,
      bio: 'Mi sentido del humor.',
      email: name + '@example.test',
      password: 'OnlyFachos-test-2026',
      birthdate: '1995-01-01',
      gender: 'hombre',
      city: 'Santiago',
      terms: true,
      valuesConsent: true,
    });
    assert.equal(r.status, 201);
    return r.data;
  }
  const a = await account('ArchiveA'),
    b = await account('ArchiveB'),
    other = await account('ArchiveOther');
  const match = (await request('/conversations', a.token, { targetId: b.user.id })).data.id;
  const original = await request('/conversations/' + match + '/messages', b.token, {
    text: 'Primer mensaje',
  });
  assert.equal(original.status, 201);
  const messagesBefore = db.prepare('SELECT count(*) AS n FROM messages').get().n;
  const pushBefore = db.prepare('SELECT count(*) AS n FROM push_outbox').get().n;
  const usersBefore = db.prepare('SELECT * FROM users WHERE seed=0').all();
  // Simulate opening a pre-feature database with existing accounts and messages.
  await new Promise((r) => server.close(r));
  await app.locals.push.close();
  db.exec('DROP TABLE conversation_archives');
  db.close();
  db = openDatabase(file);
  app = createApp(db, { demoEnabled: true });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/api`;
  assert.deepEqual(db.prepare('SELECT * FROM users WHERE seed=0').all(), usersBefore);
  assert.equal(db.prepare('SELECT count(*) AS n FROM messages').get().n, messagesBefore);
  const archive = async (token, archived) =>
    request('/conversations/' + match + '/archive', token, { archived }, 'PUT');
  assert.equal((await archive(other.token, true)).status, 404);
  assert.equal(
    (await request('/conversations/' + match + '/archive', a.token, { archived: 'true' }, 'PUT'))
      .status,
    400,
  );
  assert.equal((await archive(a.token, true)).status, 200);
  db.exec('VACUUM');
  assert.equal((await request('/conversations/' + match, a.token)).data.archived, true);
  assert.equal((await request('/conversations/' + match, b.token)).data.archived, false);
  assert.equal(db.prepare('SELECT count(*) AS n FROM messages').get().n, messagesBefore);
  assert.equal(db.prepare('SELECT count(*) AS n FROM push_outbox').get().n, pushBefore);
  await new Promise((r) => server.close(r));
  await app.locals.push.close();
  db.close();
  db = openDatabase(file);
  app = createApp(db, { demoEnabled: true });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/api`;
  assert.equal((await request('/conversations/' + match, a.token)).data.archived, true);
  const sameTime = db
    .prepare('SELECT max(created_at) AS n FROM messages WHERE match_id=?')
    .get(match).n;
  db.prepare(
    'INSERT INTO messages(id,match_id,sender_id,text,created_at,kind) VALUES(?,?,?,?,?,?)',
  ).run('same-ms', match, b.user.id, 'Mensaje posterior en el mismo milisegundo', sameTime, 'text');
  assert.equal((await request('/conversations/' + match, a.token)).data.archived, false);
  assert.equal((await archive(a.token, true)).status, 200);
  assert.equal((await archive(a.token, false)).status, 200);
  assert.equal((await request('/conversations/' + match, a.token)).data.archived, false);
  db.prepare('UPDATE messages SET created_at=? WHERE match_id=?').run(
    Date.now() - 15 * 86400000,
    match,
  );
  assert.equal((await request('/conversations/' + match, b.token)).data.archived, true);
  assert.equal((await request('/conversations/' + match, a.token)).data.archived, false);
  await request('/blocks', b.token, { targetId: a.user.id });
  assert.equal((await archive(a.token, true)).status, 404);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});
