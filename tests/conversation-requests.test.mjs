import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createConversationRequests, CONTACT_WINDOW_MS } from '../server/conversation-requests.mjs';
import { prunePrivateTelemetry } from '../server/privacy-retention.mjs';
import { filterChats, chatFilterCounts } from '../src/chat-list.mjs';

const image =
  'data:image/jpeg;base64,' +
  readFileSync(new URL('../public/photos/cafe.jpg', import.meta.url)).toString('base64');
const audio =
  'data:audio/webm;base64,' + Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]).toString('base64');
function addUser(db, id) {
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
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
    createHash('sha256').update(token).digest('hex'),
    id,
    Date.now() + 3600_000,
  );
  return token;
}
async function fixture(t, extra = {}) {
  const db = openDatabase(':memory:');
  const tokens = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, addUser(db, id)]));
  const app = createApp(db, {
    production: false,
    demoEnabled: true,
    registrationProtection: { enabled: false },
    photoModeration: { required: false },
    ...extra,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await app.locals.push.close();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, actor, body, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(actor ? { Authorization: 'Bearer ' + tokens[actor] } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  }
  async function open(actor = 'a', target = 'b') {
    const response = await request('/conversations', actor, { targetId: target });
    assert.equal(response.status, 201);
    return response.data;
  }
  const send = (id, actor, text, legacy = false, kind = 'text') =>
    request(`/${legacy ? 'matches' : 'conversations'}/${id}/messages`, actor, { kind, text });
  const answer = (id, actor, accept) => request(`/conversations/${id}/request`, actor, { accept });
  return { db, app, tokens, request, open, send, answer };
}

test('new direct contact is one text introduction, invisible to the recipient until actually sent', async (t) => {
  const f = await fixture(t);
  const chat = await f.open();
  assert.equal(chat.request.status, 'pending');
  assert.equal(chat.request.direction, 'outgoing');
  assert.equal(chat.request.canSendText, true);
  assert.equal(chat.request.canSendMedia, false);
  assert.equal((await f.request('/conversations', 'a')).data.length, 1);
  assert.deepEqual((await f.request('/conversations', 'b')).data, []);
  assert.deepEqual((await f.request('/matches', 'b')).data, []);
  assert.equal((await f.open()).id, chat.id);
  assert.equal((await f.send(chat.id, 'a', 'Hola, me llamó la atención tu perfil.')).status, 201);
  for (const legacy of [false, true]) {
    const second = await f.send(chat.id, 'a', 'No se debe enviar dos veces', legacy);
    assert.equal(second.status, 403);
    assert.equal(second.data.code, 'CONVERSATION_REQUEST_PENDING');
  }
  const incoming = (await f.request('/conversations', 'b')).data[0];
  assert.equal(incoming.unread, 1);
  assert.equal(incoming.request.direction, 'incoming');
  assert.equal(incoming.request.canRespond, true);
  assert.equal(incoming.request.canSendText, false);
  assert.equal((await f.request('/matches', 'b')).data[0].request.status, 'pending');
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM messages').get().n, 1);
});

test('reading, opening, archiving, mutual likes and invalid replies never silently accept a request', async (t) => {
  const f = await fixture(t);
  const chat = await f.open();
  await f.send(chat.id, 'a', 'Primera presentación');
  const received = (await f.request('/conversations/' + chat.id, 'b')).data;
  assert.equal((await f.open('b', 'a')).id, chat.id);
  assert.equal(
    (
      await f.request('/conversations/' + chat.id + '/read', 'b', {
        through: received.messages[0].createdAt,
      })
    ).status,
    200,
  );
  assert.equal(
    (await f.request('/conversations/' + chat.id + '/archive', 'b', { archived: true }, 'PUT'))
      .status,
    200,
  );
  for (const [actor, targetId] of [
    ['a', 'b'],
    ['b', 'a'],
  ])
    assert.equal((await f.request('/swipes', actor, { targetId, action: 'like' })).status, 201);
  assert.equal((await f.send(chat.id, 'b', '   ', true)).status, 400);
  assert.equal((await f.send(chat.id, 'b', '', false)).status, 400);
  assert.equal((await f.request('/conversations/' + chat.id, 'b')).data.request.status, 'pending');
  assert.equal((await f.send(chat.id, 'a', 'Sigo bloqueado')).status, 403);
});

test('only the recipient can explicitly accept; acceptance is idempotent by conflict and opens both directions', async (t) => {
  const f = await fixture(t);
  const chat = await f.open();
  await f.send(chat.id, 'a', 'Presentación');
  assert.equal((await f.answer(chat.id, 'c', true)).status, 404);
  assert.equal((await f.answer(chat.id, 'a', true)).status, 403);
  assert.equal(
    (await f.request(`/conversations/${chat.id}/request`, 'b', { accept: 'yes' })).status,
    400,
  );
  const result = await f.answer(chat.id, 'b', true);
  assert.equal(result.status, 200);
  assert.equal(result.data.request.status, 'accepted');
  assert.equal(result.data.request.canSendMedia, true);
  assert.equal((await f.answer(chat.id, 'b', true)).status, 409);
  assert.equal((await f.answer(chat.id, 'b', false)).status, 409);
  for (const actor of ['a', 'b']) {
    assert.equal((await f.send(chat.id, actor, 'Texto aceptado')).status, 201);
    assert.equal((await f.send(chat.id, actor, 'BASADO', false, 'sticker')).status, 201);
  }
});

test('a deliberate text reply accepts the request for installed clients on either message route', async (t) => {
  for (const legacy of [false, true])
    await t.test(legacy ? 'legacy' : 'current', async (t) => {
      const f = await fixture(t);
      const chat = await f.open();
      await f.send(chat.id, 'a', '¿Conversamos?', legacy);
      const reply = await f.send(chat.id, 'b', 'Sí, encantada.', legacy);
      assert.equal(reply.status, 201);
      assert.equal(
        (await f.request('/conversations/' + chat.id, 'a')).data.request.status,
        'accepted',
      );
      assert.equal((await f.send(chat.id, 'a', 'Gracias por responder', !legacy)).status, 201);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 1);
    });
});

test('pending contacts cannot use files, stickers, reactions, signals or dates as a bypass', async (t) => {
  let detectorCalls = 0;
  const f = await fixture(t, {
    photoModeration: {
      required: true,
      url: 'http://127.0.0.1:8181/v1/moderate',
      token: 'isolated-fixture-token-'.repeat(3),
      fetch: async () => {
        detectorCalls++;
        throw Error('Must not reach the detector');
      },
    },
  });
  const chat = await f.open();
  await f.send(chat.id, 'a', 'Solo texto inicialmente');
  const messageId = f.db.prepare('SELECT id FROM messages').get().id;
  for (const actor of ['a', 'b']) {
    for (const [kind, text] of [
      ['image', image],
      ['audio', audio],
      ['sticker', 'BASADO'],
    ])
      assert.equal((await f.send(chat.id, actor, text, false, kind)).status, 403);
    for (const [suffix, body] of [
      ['/signal', { plan: 'Un café' }],
      ['/invitations', { plan: 'Un café' }],
      ['/reactions', { messageId, reaction: '❤️' }],
      [
        '/proposals',
        {
          day: new Date(Date.now() + 86400_000).toISOString(),
          place: 'Café público',
          timezone: 'Europe/Madrid',
        },
      ],
    ])
      assert.equal(
        (await f.request('/conversations/' + chat.id + suffix, actor, body)).status,
        403,
      );
  }
  assert.equal(detectorCalls, 0);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM messages').get().n, 1);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM push_outbox').get().n, 0);
});

test('rejection is durable across reopening, blocking/unblocking and legacy mutual-like routes', async (t) => {
  const f = await fixture(t);
  const chat = await f.open();
  await f.send(chat.id, 'a', 'Presentación para cerrar');
  assert.equal((await f.answer(chat.id, 'b', false)).status, 200);
  for (const actor of ['a', 'b'])
    for (const legacy of [false, true])
      assert.equal(
        (await f.send(chat.id, actor, 'No se reabre', legacy)).data.code,
        'CONVERSATION_REQUEST_DECLINED',
      );
  const again = await f.open();
  assert.equal(again.id, chat.id);
  assert.equal(again.request.status, 'declined');
  assert.equal(again.archived, true);
  assert.equal((await f.answer(chat.id, 'b', true)).status, 409);
  assert.equal((await f.request('/blocks', 'a', { targetId: 'b' })).status, 201);
  assert.equal((await f.request('/me/blocked/b', 'a', null, 'DELETE')).status, 200);
  assert.equal(
    (await f.request('/conversations', 'a', { targetId: 'b' })).data.code,
    'CONVERSATION_REQUEST_DECLINED',
  );
  assert.equal((await f.request('/conversations', 'b', { targetId: 'a' })).status, 403);
  assert.equal((await f.request('/swipes', 'a', { targetId: 'b', action: 'like' })).status, 201);
  assert.equal((await f.request('/swipes', 'b', { targetId: 'a', action: 'like' })).status, 403);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM matches').get().n, 0);
});

test('simultaneous introductions and conflicting answers cannot send two requests or override consent', async (t) => {
  const f = await fixture(t);
  const chat = await f.open();
  const sends = await Promise.all(
    Array.from({ length: 12 }, (_, i) => f.send(chat.id, 'a', 'Presentación ' + i, !!(i % 2))),
  );
  assert.equal(sends.filter((s) => s.status === 201).length, 1);
  assert.equal(sends.filter((s) => s.status === 403).length, 11);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 1);
  const responses = await Promise.all([
    f.answer(chat.id, 'b', false),
    f.answer(chat.id, 'b', true),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  const final = f.db.prepare('SELECT status FROM conversation_requests').get().status;
  assert.equal(final, responses.find((r) => r.status === 200).data.request.status);
});

test('a failed insert rolls back both implicit consent and the one-introduction marker', async (t) => {
  const f = await fixture(t);
  const chat = await f.open();
  f.db.exec(`CREATE TRIGGER refuse_fixture_message BEFORE INSERT ON messages
    BEGIN SELECT RAISE(ABORT,'isolated request fixture refusal'); END`);
  assert.equal((await f.send(chat.id, 'a', 'Fallará')).status, 500);
  assert.equal(
    f.db.prepare('SELECT introduction_sent FROM conversation_requests').get().introduction_sent,
    0,
  );
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 0);
  assert.equal((await f.send(chat.id, 'b', 'Respuesta que falla', true)).status, 500);
  assert.equal(f.db.prepare('SELECT status FROM conversation_requests').get().status, 'pending');
  f.db.exec('DROP TRIGGER refuse_fixture_message');
  assert.equal((await f.send(chat.id, 'a', 'Se puede reintentar')).status, 201);
});

test('first-contact quota is account-wide and is not refunded by blocking a conversation', async (t) => {
  const f = await fixture(t);
  for (let i = 0; i < 10; i++) {
    const target = 'target' + i;
    f.tokens[target] = addUser(f.db, target);
    const chat = await f.open('a', target);
    assert.equal((await f.send(chat.id, 'a', 'Presentación ' + i, !!(i % 2))).status, 201);
    assert.equal((await f.request('/blocks', 'a', { targetId: target })).status, 201);
  }
  const extra = await f.open();
  const limited = await f.send(extra.id, 'a', 'Undécima solicitud', true);
  assert.equal(limited.status, 429);
  assert.equal(limited.data.code, 'CONTACT_REQUEST_LIMITED');
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(
    f.db.prepare('SELECT introduction_sent FROM conversation_requests').get().introduction_sent,
    0,
  );
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 10);
  assert.equal((await f.request('/conversations', 'b')).data.length, 0);
  assert.equal((await f.send(extra.id, 'b', 'Acepto conversar contigo')).status, 201);
  assert.equal(
    (await f.send(extra.id, 'a', 'Un chat aceptado no consume nuevas solicitudes')).status,
    201,
  );
});

test('request state, denials and contact budgets survive SQLite reopening while existing chats remain open', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-requests-'));
  const filename = join(directory, 'fixture.sqlite');
  let db;
  try {
    db = openDatabase(filename);
    addUser(db, 'a');
    addUser(db, 'b');
    addUser(db, 'c');
    db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('old', 'a', 'b', Date.now());
    db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('new', 'a', 'c', Date.now());
    const originalUsers = JSON.stringify(db.prepare('SELECT * FROM users ORDER BY id').all());
    // Disposable fixture only: emulate a database without this delivery's tables.
    db.exec(
      'DROP TABLE conversation_requests; DROP TABLE declined_contacts; DROP TABLE contact_request_attempts',
    );
    db.close();
    db = openDatabase(filename);
    const old = db.prepare("SELECT * FROM matches WHERE id='old'").get();
    const recent = db.prepare("SELECT * FROM matches WHERE id='new'").get();
    let clock = Date.now();
    let service = createConversationRequests(db, { now: () => clock });
    assert.equal(service.state(old, 'a').status, 'accepted');
    service.writeMessage(old, 'a', 'sticker', 'BASADO');
    service.create(recent, 'a');
    service.writeMessage(recent, 'a', 'text', 'Solo una presentación');
    db.close();
    db = openDatabase(filename);
    service = createConversationRequests(db, { now: () => clock });
    assert.equal(
      JSON.stringify(db.prepare('SELECT * FROM users ORDER BY id').all()),
      originalUsers,
    );
    assert.equal(service.state(recent, 'a').status, 'pending');
    assert.throws(() => service.writeMessage(recent, 'a', 'text', 'No repetir'), { status: 403 });
    service.answer(recent, 'c', false);
    db.close();
    db = openDatabase(filename);
    service = createConversationRequests(db, { now: () => clock });
    assert.throws(() => service.assertPairAvailable('c', 'a'), {
      code: 'CONVERSATION_REQUEST_DECLINED',
    });
    assert.equal(service.state(old, 'a').status, 'accepted');
    assert.equal(db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 1);
    clock += CONTACT_WINDOW_MS;
    prunePrivateTelemetry(db, clock);
    assert.equal(db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 0);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    try {
      db?.close();
    } catch {}
    await rm(directory, { recursive: true, force: true });
  }
});

test('reporting/blocking a pending contact keeps evidence and deleting either account clears request metadata', async (t) => {
  for (const actor of ['a', 'b'])
    await t.test(actor, async (t) => {
      const f = await fixture(t);
      const chat = await f.open();
      await f.send(chat.id, 'a', 'Texto adjunto a una denuncia de solicitud');
      await f.answer(chat.id, 'b', false);
      assert.equal(
        (
          await f.request('/reports', 'b', {
            targetId: 'a',
            reason: 'Acoso o amenazas',
            alsoBlock: true,
            includeConversation: true,
          })
        ).status,
        201,
      );
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 1);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM conversation_requests').get().n, 0);
      assert.equal((await f.request('/me', actor, null, 'DELETE')).status, 200);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM declined_contacts').get().n, 0);
      assert.equal(f.db.prepare('SELECT count(*) AS n FROM report_evidence').get().n, 0);
    });
});

test('request filter distinguishes pending inbox entries, accepted chats and closed archived requests', () => {
  const chats = [
    {
      id: 'in',
      request: { status: 'pending', direction: 'incoming' },
      archived: false,
      profile: { name: 'Tomás' },
    },
    {
      id: 'out',
      request: { status: 'pending', direction: 'outgoing' },
      archived: false,
      profile: { name: 'Ana' },
    },
    { id: 'open', request: { status: 'accepted' }, archived: false, profile: { name: 'Bea' } },
    { id: 'closed', request: { status: 'declined' }, archived: true, profile: { name: 'Carlos' } },
  ];
  assert.deepEqual(
    filterChats(chats, 'requests').map((c) => c.id),
    ['in', 'out'],
  );
  assert.deepEqual(
    filterChats(chats, 'requests', 'tomas').map((c) => c.id),
    ['in'],
  );
  assert.equal(chatFilterCounts(chats).requests, 2);
  assert.deepEqual(
    filterChats(chats, 'archived').map((c) => c.id),
    ['closed'],
  );
});

test('first-contact rolling quota releases a slot exactly at 24 hours without granting consent', () => {
  const db = openDatabase(':memory:');
  try {
    addUser(db, 'sender');
    let clock = Date.now();
    const service = createConversationRequests(db, { now: () => clock });
    for (let i = 0; i < 11; i++) {
      const target = 'target-' + i;
      addUser(db, target);
      const [a, b] = ['sender', target].sort();
      db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('chat-' + i, a, b, clock);
      const match = db.prepare('SELECT * FROM matches WHERE id=?').get('chat-' + i);
      service.create(match, 'sender');
      if (i < 10) service.writeMessage(match, 'sender', 'text', 'Primera presentación');
    }
    const last = db.prepare("SELECT * FROM matches WHERE id='chat-10'").get();
    clock += CONTACT_WINDOW_MS - 1;
    assert.throws(() => service.writeMessage(last, 'sender', 'text', 'Todavía no'), {
      status: 429,
      retryAfter: 1,
    });
    assert.equal(service.state(last, 'sender').introductionSent, false);
    clock++;
    service.writeMessage(last, 'sender', 'text', 'Ahora sí');
    assert.equal(service.state(last, 'sender').status, 'pending');
    assert.equal(service.state(last, 'sender').introductionSent, true);
    assert.equal(db.prepare('SELECT count(*) AS n FROM contact_request_attempts').get().n, 1);
    assert.throws(() => service.answer(last, 'outsider', true), { status: 404 });
  } finally {
    db.close();
  }
});
