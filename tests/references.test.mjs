import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { referenceProgress, referenceQuality } from '../server/reference-rules.mjs';

function history(a, b, count = 101) {
  return Array.from({ length: count }, (_, i) => ({
    id: 'ref-history-' + i,
    sender_id: i % 2 ? a : b,
    text: 'Conversación real ' + i,
    kind: 'text',
    created_at: Date.UTC(2026, 10, 28 + (i % 3), 15),
  }));
}
test('reference unlock uses Chile calendar days, mutual participation and meaningful messages', () => {
  assert.equal(referenceProgress(history('a', 'b', 100), 'a', 'b').eligible, false);
  assert.equal(referenceProgress(history('a', 'b'), 'a', 'b').eligible, true);
  const onesided = history('a', 'a');
  assert.equal(referenceProgress(onesided, 'a', 'b').eligible, false);
  const twoDays = history('a', 'b').map((m, i) => ({
    ...m,
    created_at: Date.UTC(2026, 10, 28 + (i % 2), 15),
  }));
  assert.equal(referenceProgress(twoDays, 'a', 'b').eligible, false);
  const boundary = history('a', 'b').map((m, i) => ({
    ...m,
    created_at: Date.parse(i % 2 ? '2026-12-02T23:00:00Z' : '2026-12-03T01:00:00Z'),
  }));
  assert.equal(referenceProgress(boundary, 'a', 'b').days, 1);
  const ignored = [
    '😀',
    '1️⃣🇨🇱👍🏽',
    '❤️',
    '   ',
    '☕ Propuesta de cita: fecha',
    'Retiré mi propuesta de cita: lugar',
  ].map((text) => ({ ...history('a', 'b')[0], text }));
  ignored.push({ ...ignored[0], text: 'BASADO', kind: 'sticker' });
  assert.equal(referenceProgress([...history('a', 'b', 100), ...ignored], 'a', 'b').messages, 100);
  assert.equal(
    referenceProgress([...history('a', 'b', 100), { ...ignored[0], kind: 'audio' }], 'a', 'b')
      .eligible,
    true,
  );
  assert.equal(referenceQuality('atento', 'mujer'), 'Atenta');
  assert.equal(referenceQuality('atento', 'hombre'), 'Atento');
});

test('references preserve old data, persist, enforce privacy and moderation, remain silent and cascade on deletion', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'onlyfachos-references-')),
    file = join(dir, 'data.sqlite');
  let db = openDatabase(file),
    app,
    server,
    base;
  async function start() {
    app = createApp(db, { demoEnabled: true });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}/api`;
  }
  async function stop() {
    await new Promise((r) => server.close(r));
    await app.locals.push.close();
  }
  await start();
  t.after(async () => {
    await stop();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  async function req(path, token, body, method = body ? 'POST' : 'GET', origin = false) {
    const r = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(origin ? { Origin: 'http://localhost:3000' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json() };
  }
  async function account(name) {
    const r = await req('/auth/register', null, {
      name,
      bio: 'Mi sentido del humor.',
      email: name + '@example.test',
      password: 'OnlyFachos-references-2026!',
      birthdate: '1995-01-01',
      gender: 'mujer',
      city: 'Santiago',
      terms: true,
      valuesConsent: true,
    });
    assert.equal(r.status, 201);
    return r.data;
  }
  const a = await account('RefA'),
    b = await account('RefB'),
    viewer = await account('RefViewer'),
    op = await account('RefOperator');
  db.prepare("UPDATE users SET moderation_role='moderator' WHERE id=?").run(op.user.id);
  const match = (await req('/conversations', a.token, { targetId: b.user.id })).data.id;
  assert.equal((await req('/conversations/' + match + '/request', b.token, { accept: true })).status, 200);
  const route = '/conversations/' + match + '/references';
  assert.equal((await req(route, a.token, { qualities: ['atento'] })).status, 403);
  const stmt = db.prepare(
    'INSERT INTO messages(id,match_id,sender_id,text,created_at,kind) VALUES(?,?,?,?,?,?)',
  );
  for (const m of history(a.user.id, b.user.id))
    stmt.run(m.id, match, m.sender_id, m.text, m.created_at, m.kind);
  const originalUsers = db.prepare('SELECT * FROM users ORDER BY id').all(),
    originalMessages = db.prepare('SELECT * FROM messages ORDER BY id').all();
  await stop();
  db.exec('DROP TABLE profile_references');
  db.close();
  db = openDatabase(file);
  await start();
  assert.deepEqual(db.prepare('SELECT * FROM users ORDER BY id').all(), originalUsers);
  assert.deepEqual(db.prepare('SELECT * FROM messages ORDER BY id').all(), originalMessages);
  const initialPush = db.prepare('SELECT count(*) AS n FROM push_outbox').get().n;
  assert.equal((await req('/conversations/' + match, a.token)).data.reference.eligible, true);
  assert.equal((await req(route, viewer.token, { qualities: ['atento'] })).status, 404);
  assert.equal((await req(route, a.token, { qualities: ['atento', 'atento'] })).status, 400);
  assert.equal((await req(route, a.token, { qualities: ['unknown'] })).status, 400);
  assert.equal(
    (await req(route, a.token, { qualities: ['atento'], text: 'x'.repeat(141) })).status,
    400,
  );
  const named = await req(route, a.token, {
    qualities: ['atento', 'buena_conversa'],
    text: 'Gran conversación.',
    anonymous: false,
  });
  assert.equal(named.status, 201);
  assert.equal((await req(route, a.token, { qualities: ['atento'] })).status, 409);
  const anon = await req(route, b.token, {
    qualities: ['respetuoso'],
    text: 'Escucha con respeto.',
    anonymous: true,
  });
  assert.equal(anon.status, 201);
  assert.equal((await req('/people/' + b.user.id + '/references')).status, 401);
  const visible = async (person, token = viewer.token) =>
    (await req('/people/' + person.user.id + '/references', token)).data;
  let listing = await visible(b);
  assert.equal(listing.total, 1);
  assert.equal(listing.references[0].text, '');
  assert.deepEqual(listing.references[0].author, { name: 'RefA' });
  const anonymous = (await visible(a)).references[0];
  assert.equal(anonymous.author, null);
  assert.equal(anonymous.anonymous, true);
  for (const forbidden of [
    'RefB',
    b.user.id,
    match,
    'senderId',
    'target_id',
    'author_id',
    'textStatus',
  ])
    assert.ok(!JSON.stringify(anonymous).includes(forbidden), forbidden);
  const mine = (await req('/me/references', b.token)).data;
  assert.equal(mine.authored[0].text, 'Escucha con respeto.');
  assert.equal(mine.authored[0].textStatus, 'pending');
  assert.equal(mine.received[0].text, '');
  const mod = '/moderation/references/' + named.data.id;
  assert.equal((await req('/moderation/references', a.token)).status, 403);
  assert.equal((await req('/moderation/references', op.token)).data.references.length, 2);
  assert.equal(
    (await req(mod, op.token, { status: 'approved', reason: 'Frase positiva' }, 'PATCH')).status,
    403,
  );
  assert.equal(
    (await req(mod, a.token, { status: 'approved', reason: 'Frase positiva' }, 'PATCH', true))
      .status,
    403,
  );
  assert.equal(
    (await req(mod, op.token, { status: 'approved', reason: 'Frase positiva' }, 'PATCH', true))
      .status,
    200,
  );
  assert.equal((await visible(b)).references[0].text, 'Gran conversación.');
  assert.equal(
    db.prepare("SELECT count(*) AS n FROM moderation_audit WHERE action='reference_text'").get().n,
    1,
  );
  const hide = '/me/references/' + named.data.id + '/visibility';
  assert.equal((await req(hide, a.token, { hidden: true }, 'PUT')).status, 404);
  assert.equal((await req(hide, b.token, { hidden: 'true' }, 'PUT')).status, 400);
  assert.equal((await req(hide, b.token, { hidden: true }, 'PUT')).status, 200);
  assert.equal((await visible(b)).total, 0);
  assert.deepEqual((await visible(b)).counts, []);
  assert.equal((await req('/me/references', b.token)).data.received[0].hidden, true);
  assert.ok(!('hidden' in (await req('/me/references', a.token)).data.authored[0]));
  await stop();
  db.close();
  db = openDatabase(file);
  await start();
  assert.equal((await visible(b)).total, 0);
  await req(hide, b.token, { hidden: false }, 'PUT');
  assert.equal((await visible(b)).total, 1);
  await req(mod, op.token, { status: 'rejected', reason: 'Nueva revisión' }, 'PATCH', true);
  assert.equal((await visible(b)).references[0].text, '');
  db.prepare("UPDATE users SET moderation_status='suspended' WHERE id=?").run(a.user.id);
  assert.equal((await visible(b)).total, 0);
  db.prepare("UPDATE users SET moderation_status='active' WHERE id=?").run(a.user.id);
  db.prepare('INSERT INTO blocks VALUES(?,?)').run(viewer.user.id, a.user.id);
  assert.equal((await visible(b)).total, 0);
  db.prepare('DELETE FROM blocks WHERE user_id=?').run(viewer.user.id);
  db.prepare('INSERT INTO blocks VALUES(?,?)').run(b.user.id, a.user.id);
  assert.equal((await visible(b)).total, 0);
  assert.equal((await visible(a)).total, 0);
  db.prepare('DELETE FROM blocks WHERE user_id=?').run(b.user.id);
  assert.equal((await req('/me/references/' + named.data.id, b.token, null, 'DELETE')).status, 404);
  assert.equal((await req('/me/references/' + named.data.id, a.token, null, 'DELETE')).status, 200);
  assert.equal((await visible(b)).total, 0);
  assert.equal((await req(route, a.token, { qualities: ['atento'] })).status, 409);
  assert.equal((await req('/me/export', b.token)).data.references[0].text, 'Escucha con respeto.');
  assert.equal(db.prepare('SELECT count(*) AS n FROM push_outbox').get().n, initialPush);
  assert.deepEqual(db.prepare('SELECT * FROM messages ORDER BY id').all(), originalMessages);
  db.prepare('DELETE FROM users WHERE id=?').run(b.user.id);
  assert.equal(db.prepare('SELECT count(*) AS n FROM profile_references').get().n, 0);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});
