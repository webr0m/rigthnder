import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createPhotoModeration } from '../server/photo-moderation.mjs';

const image = (name) => 'data:image/jpeg;base64,' +
  readFileSync(new URL('../public/photos/' + name + '.jpg', import.meta.url)).toString('base64');
const safe = image('cafe');
const flaggedFixture = image('coast'); // Benign fixture: tests mock the verdict, never use unsafe photos.
const profile = {
  bio: 'Mi curiosidad por aprender.',
  name: 'Photo fixture', birthdate: '1995-01-01', gender: 'mujer', city: 'Santiago',
  password: 'Photo-moderation-2026!', terms: true, valuesConsent: true,
};
function detectorConfig(state) {
  return {
    url: 'http://127.0.0.1:8181/v1/moderate', token: 'private-moderation-token-'.repeat(2), required: true,
    warn: () => { state.warnings = (state.warnings || 0) + 1; },
    fetch: async (url, options) => {
      state.calls = (state.calls || 0) + 1;
      assert.equal(url, 'http://127.0.0.1:8181/v1/moderate');
      assert.match(options.headers.Authorization, /^Bearer private-/);
      assert.equal(options.redirect, 'error');
      if (state.unavailable) throw Error('Private model internals');
      if (state.pause) await state.pause();
      const body = JSON.parse(options.body);
      assert.deepEqual(Object.keys(body).sort(), ['photos', 'policy']);
      return Response.json(state.response || {
        policy: body.policy,
        results: body.photos.map((item) => ({
          id: item.id,
          verdict: !state.approveAll && item.image === flaggedFixture ? 'rejected' : 'approved',
        })),
      });
    },
  };
}
async function fixture(t) {
  const db = openDatabase(':memory:');
  const state = {};
  const app = createApp(db, {
    registrationProtection: { enabled: false }, photoModeration: detectorConfig(state),
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((r) => server.close(r)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, body, token, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + path, {
      method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  return { db, state, request };
}

test('flagged registration photos are rejected before an account, verification email or session is created', async (t) => {
  const { db, state, request } = await fixture(t);
  const rejected = await request('/auth/register', {
    ...profile, email: 'flagged@example.test', community: { photos: [safe, flaggedFixture] },
  });
  assert.equal(rejected.status, 422);
  assert.equal(rejected.data.code, 'PHOTO_REJECTED');
  assert.equal(db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM email_verifications').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
  assert.equal(state.calls, 1);
});

test('new profile and chat images are checked server-side while unchanged photos can still be edited', async (t) => {
  const { db, state, request } = await fixture(t);
  const a = (await request('/auth/register', {
    ...profile, email: 'safe-a@example.test', community: { photos: [safe, safe] },
  })).data;
  const b = (await request('/auth/register', { ...profile, email: 'safe-b@example.test' })).data;
  assert.ok(a.token && b.token);
  assert.equal(state.calls, 1);
  state.unavailable = true;
  const edited = await request('/me', { ...a.user, bio: 'Texto sin nueva foto' }, a.token, 'PUT');
  assert.equal(edited.status, 200);
  state.unavailable = false;
  const changed = await request('/me', {
    ...edited.data, community: { ...edited.data.community, photos: [safe, flaggedFixture] },
  }, a.token, 'PUT');
  assert.equal(changed.status, 422);
  assert.equal(db.prepare('SELECT photo FROM users WHERE id=?').get(a.user.id).photo, safe);
  const primaryOnly = await request('/me', { ...b.user, photo: flaggedFixture }, b.token, 'PUT');
  assert.equal(primaryOnly.status, 422);
  const alternative = await request('/me/community', {
    photos: [safe, flaggedFixture],
  }, a.token, 'PUT');
  assert.equal(alternative.status, 422);
  assert.equal(alternative.data.code, 'PHOTO_REJECTED');
  const chat = (await request('/conversations', { targetId: b.user.id }, a.token)).data;
  assert.equal((await request(`/conversations/${chat.id}/request`, { accept: true }, b.token)).status, 200);
  const rejected = await request(`/conversations/${chat.id}/messages`, { kind: 'image', text: flaggedFixture }, a.token);
  assert.equal(rejected.status, 422);
  assert.equal(db.prepare('SELECT count(*) AS n FROM messages WHERE match_id=?').get(chat.id).n, 0);
  assert.equal((await request(`/conversations/${chat.id}/messages`, { kind: 'image', text: safe }, a.token)).status, 201);
  assert.equal((await request(`/conversations/${chat.id}/messages`, { text: 'Hola' }, a.token)).status, 201);
});

test('outages, timeouts and malformed or partial model answers never approve new images', async (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  for (const response of [
    {}, { policy: 'other', results: [] }, { policy: 'nudity-v1', results: [] },
    { policy: 'nudity-v1', results: [null] },
  ]) {
    const service = createPhotoModeration(db, detectorConfig({ response }));
    await assert.rejects(service.check([safe]), { status: 503 });
  }
  const unavailable = createPhotoModeration(db, detectorConfig({ unavailable: true }));
  await assert.rejects(unavailable.check([safe]), { status: 503 });
  const hung = createPhotoModeration(db, {
    ...detectorConfig({}), timeoutMs: 10, fetch: () => new Promise(() => {}),
  });
  await assert.rejects(hung.check([safe]), { status: 503 });
  const absent = createPhotoModeration(db, { url: '', required: true });
  await assert.rejects(absent.check([safe]), { status: 503 });
  assert.equal(db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
});

test('approval cache is hash-only, expires and is scoped to policy; upload budgets persist', async (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  let now = Date.now();
  const state = {};
  const config = { ...detectorConfig(state), now: () => now, requestsHourly: 1 };
  const service = createPhotoModeration(db, config);
  await service.check([safe], { actor: 'test-user' });
  await service.check([safe], { actor: 'test-user' });
  assert.equal(state.calls, 1);
  const cache = JSON.stringify(db.prepare('SELECT * FROM photo_moderation_cache').all());
  assert.doesNotMatch(cache, /data:image|test-user/);
  const another = createPhotoModeration(db, config);
  await assert.rejects(another.check([flaggedFixture], { actor: 'test-user' }), { status: 429 });
  now += 25 * 60 * 60_000;
  await another.check([safe], { actor: 'test-user' });
  assert.equal(state.calls, 2);
  const changedPolicy = createPhotoModeration(db, { ...config, policy: 'nudity-v2', requestsHourly: 10 });
  await changedPolicy.check([safe], { actor: 'test-user' });
  assert.equal(state.calls, 3);
});

test('Google registration cannot bypass private photo moderation', async (t) => {
  const { db, request } = await fixture(t);
  const { createHash } = await import('node:crypto');
  const ticket = 'e'.repeat(64);
  db.prepare('INSERT INTO oauth_pending VALUES (?,?,?)').run(
    createHash('sha256').update(ticket).digest('hex'),
    JSON.stringify({ sub: 'photo-google', email: 'photo-google@example.test' }), Date.now() + 60000,
  );
  const result = await request('/auth/google/complete', { ...profile, ticket, community: { photos: [safe, flaggedFixture] } });
  assert.equal(result.status, 422);
  assert.equal(db.prepare('SELECT count(*) AS n FROM oauth_pending').get().n, 1);
});

test('detector downtime permits both email and Google signup without caching a false approval', async (t) => {
  const { db, state, request } = await fixture(t);
  state.unavailable = true;
  const emailResult = await request('/auth/register', {
    ...profile, email: 'offline-email@example.test', community: { photos: [safe, safe] },
  });
  assert.equal(emailResult.status, 201);
  const { createHash } = await import('node:crypto');
  const ticket = 'f'.repeat(64);
  db.prepare('INSERT INTO oauth_pending VALUES (?,?,?)').run(
    createHash('sha256').update(ticket).digest('hex'),
    JSON.stringify({ sub: 'offline-google', email: 'offline-google@example.test' }), Date.now() + 60000,
  );
  assert.equal((await request('/auth/google/complete', {
    ...profile, ticket, community: { photos: [safe, safe] },
  })).status, 201);
  assert.equal(db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 2);
  assert.equal(db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
  assert.equal(state.warnings, 1);
  state.unavailable = false;
  assert.equal((await request('/auth/register', {
    ...profile, email: 'online-rejected@example.test', community: { photos: [safe, flaggedFixture] },
  })).status, 422);
});

test('registration fallback covers outages and timeouts, not malformed answers, denials or quotas', async (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  for (const fetch of [
    async () => { throw Error('connection refused'); },
    async () => new Response('{}', { status: 503 }),
    async () => new Response('{}', { status: 429 }),
    () => new Promise(() => {}),
  ]) {
    const service = createPhotoModeration(db, { ...detectorConfig({}), fetch, timeoutMs: 10 });
    assert.deepEqual(await service.checkRegistration([safe]), { checked: false });
    await assert.rejects(service.check([safe]), { status: 503 });
  }
  for (const fetch of [
    async () => new Response('{}', { status: 401 }),
    async () => new Response('{}', { status: 403 }),
    async () => new Response('{invalid'),
    async () => Response.json({ policy: 'nudity-v1', results: [] }),
    async () => new Response('x'.repeat(20000)),
  ]) {
    const service = createPhotoModeration(db, { ...detectorConfig({}), fetch });
    await assert.rejects(service.checkRegistration([safe]), { status: 503 });
  }
  const absent = createPhotoModeration(db, { url: '', required: true, warn: () => {} });
  assert.deepEqual(await absent.checkRegistration([safe]), { checked: false });
  await assert.rejects(absent.checkRegistration(['not-an-image']), { status: 400 });
  const strict = createPhotoModeration(db, {
    ...detectorConfig({ unavailable: true }), registrationFailOpen: false,
  });
  await assert.rejects(strict.checkRegistration([safe]), { status: 503 });
  const limited = createPhotoModeration(db, {
    ...detectorConfig({ unavailable: true }), requestsHourly: 1,
  });
  await limited.checkRegistration([safe], { actor: 'outage-budget' });
  await assert.rejects(limited.checkRegistration([safe], { actor: 'outage-budget' }), { status: 429 });
  assert.equal(db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
});

test('a logout while an image is being analyzed cannot publish a late chat attachment', async (t) => {
  const { db, state, request } = await fixture(t);
  const a = (await request('/auth/register', { ...profile, email: 'late-a@example.test' })).data;
  const b = (await request('/auth/register', { ...profile, email: 'late-b@example.test' })).data;
  const chat = (await request('/conversations', { targetId: b.user.id }, a.token)).data;
  assert.equal((await request(`/conversations/${chat.id}/request`, { accept: true }, b.token)).status, 200);
  let started, release;
  const entered = new Promise((resolve) => { started = resolve; });
  const wait = new Promise((resolve) => { release = resolve; });
  state.pause = async () => { started(); await wait; };
  const pending = request(`/conversations/${chat.id}/messages`, { kind: 'image', text: safe }, a.token);
  await entered;
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(a.user.id);
  release();
  assert.equal((await pending).status, 401);
  assert.equal(db.prepare('SELECT count(*) AS n FROM messages WHERE match_id=?').get(chat.id).n, 0);
});
