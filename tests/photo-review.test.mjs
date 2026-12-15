import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { openDatabase, ownProfile, publicProfile } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createPhotoModeration, photoFingerprint } from '../server/photo-moderation.mjs';
import { createPhotoReview } from '../server/photo-review.mjs';
import { adminPasswordHash } from '../server/admin-auth.mjs';
import { base32Decode, totpAt } from '../server/admin-mfa.mjs';

const image = (name) => 'data:image/jpeg;base64,' +
  readFileSync(new URL('../public/photos/' + name + '.jpg', import.meta.url)).toString('base64');
const safe = image('cafe'), flagged = image('coast'), third = image('lucia');
const token = 'isolated-photo-service-token-'.repeat(2);
const password = 'Photo-review-admin-fixture-2026!';
const origin = 'http://localhost:3000';
const sessionOf = (response) => ({ cookie: response.headers.get('set-cookie')?.split(';')[0],
  csrf: (response.data.session || response.data).csrf });
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};
function seed(db, id, photos) {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO users(id,email,name,birthdate,gender,city,consent_at,created_at,photo,community_json,prompt)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(id, id + '@example.invalid', 'Fixture ' + id, '1990-01-01',
    'hombre', 'Madrid', now, now, photos[0] || '', JSON.stringify({ photos }), 'Plan ideal');
  const bearer = 'fixture-token-' + id;
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
    createHash('sha256').update(bearer).digest('hex'), id, Date.now() + 3600_000,
  );
  return bearer;
}
async function fixture(t, options = {}) {
  const db = openDatabase(':memory:');
  let time = Date.now();
  const state = { offline: false, healthCalls: 0, analysisCalls: 0, verdicts: new Map(), urls: [] };
  const config = {
    url: 'http://127.0.0.1:8181/v1/moderate', token, required: true, timeoutMs: 1000,
    now: () => time, warn: () => {},
    fetch: async (url, request) => {
      state.urls.push(url);
      assert.equal(request.headers.Authorization, 'Bearer ' + token);
      assert.equal(request.redirect, 'error');
      if (request.method === 'GET') {
        state.healthCalls++;
        if (state.offline) throw Error('Sensitive private diagnostics must not be logged');
        return state.healthResponse?.() || Response.json({ ready: true, policy: 'nudity-v1' });
      }
      const body = JSON.parse(request.body);
      const call = state.analysisCalls++;
      if (state.offline) throw Error('Sensitive private diagnostics must not be logged');
      if (state.onAnalysis) return state.onAnalysis(body, call);
      return Response.json({ policy: body.policy, results: body.photos.map((photo) => ({
        id: photo.id, verdict: state.verdicts.get(photo.image) || 'approved',
      })) });
    },
  };
  const app = createApp(db, {
    production: false, demoEnabled: false, registrationProtection: { enabled: false },
    recoveryMailer: null, photoModeration: config, photoReview: { now: () => time, ...options },
    adminSecurity: { key: randomBytes(32), now: () => time },
  });
  const queues = [app.locals.photoReview];
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    for (const queue of queues) await queue.close();
    await app.locals.push.close();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, { bearer, cookie, csrf, body, method = body ? 'POST' : 'GET', headers = {} } = {}) {
    const response = await fetch(base + path, {
      method, headers: { ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
        ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-Admin-CSRF': csrf } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, headers: response.headers, data: await response.json() };
  }
  function queued(id, photos) {
    const bearer = seed(db, id, photos);
    db.exec('BEGIN IMMEDIATE');
    app.locals.photoReview.enqueueRegistration(id, photos, { checked: false });
    db.exec('COMMIT');
    return bearer;
  }
  async function admin(role = 'owner', enroll = false) {
    const id = 'admin-' + role;
    db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(id, id, await adminPasswordHash(password), time);
    db.prepare('INSERT INTO admin_permissions VALUES(?,?)').run(id, role);
    const login = await request('/admin/login', {
      body: { username: id, password }, headers: { Origin: origin },
    });
    assert.equal(login.status, 200);
    let current = sessionOf(login);
    let secret;
    if (enroll) {
      const setup = await request('/admin/mfa/setup', { ...current, body: { password }, headers: { Origin: origin } });
      secret = base32Decode(setup.data.secret);
      const enabled = await request('/admin/mfa/enable', {
        ...current, body: { password, code: totpAt(secret, time) }, headers: { Origin: origin },
      });
      assert.equal(enabled.status, 200);
      current = sessionOf(enabled);
    }
    return { ...current, headers: { Origin: origin }, secret };
  }
  return { db, app, state, config, request, queued, admin,
    queue: app.locals.photoReview, now: () => time, advance: (ms = 60_000) => { time += ms; },
    otherQueue() {
      const queue = createPhotoReview(db, createPhotoModeration(db, config), { now: () => time, ...options });
      queues.push(queue); return queue;
    },
  };
}
const registration = (email, photos) => ({
  name: 'Fixture Signup', email, password: 'Isolated-registration-2026!',
  bio: 'Una curiosidad que siempre me acompaña.', birthdate: '1990-01-01', gender: 'hombre',
  city: 'Madrid', terms: true, valuesConsent: true, community: { photos },
});

test('email and Google fallback atomically enqueue only saved, unique photos without duplicating images or secrets', async (t) => {
  const f = await fixture(t);
  f.state.offline = true;
  const email = await f.request('/auth/register', { body: registration('queue-email@example.invalid', [safe, safe]) });
  assert.equal(email.status, 201);
  assert.equal(email.data.user.photoReview.pending, 1);
  const ticket = 'd'.repeat(64);
  f.db.prepare('INSERT INTO oauth_pending VALUES(?,?,?)').run(
    createHash('sha256').update(ticket).digest('hex'),
    JSON.stringify({ sub: 'queue-google', email: 'queue-google@example.invalid' }), Date.now() + 60000,
  );
  const google = await f.request('/auth/google/complete', { body: {
    ...registration('unused@example.invalid', [safe, third]), ticket,
  } });
  assert.equal(google.status, 201);
  assert.equal(google.data.user.photoReview.pending, 2);
  const dump = JSON.stringify(f.db.prepare('SELECT * FROM profile_photo_reviews').all());
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM profile_photo_reviews').get().n, 3);
  assert.doesNotMatch(dump, /data:image|Bearer|example.invalid/);
  assert.ok(!dump.includes(token));
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
  assert.equal((await f.request('/auth/register', { body: registration('queue-email@example.invalid', [third, third]) })).status, 409);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM profile_photo_reviews').get().n, 3);
});

test('strict denials and successful synchronous checks never create fallback jobs', async (t) => {
  const f = await fixture(t);
  f.state.verdicts.set(flagged, 'rejected');
  assert.equal((await f.request('/auth/register', {
    body: registration('rejected@example.invalid', [safe, flagged]),
  })).status, 422);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM profile_photo_reviews').get().n, 0);
  assert.equal((await f.request('/auth/register', {
    body: registration('approved@example.invalid', [safe, safe]),
  })).status, 201);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM profile_photo_reviews').get().n, 0);
});

test('offline health waits with backoff; recovery uses the same authenticated endpoint and never a fallback approval', async (t) => {
  const f = await fixture(t);
  const bearer = f.queued('target', [safe, safe]);
  f.state.offline = true;
  const unavailable = await f.queue.drain();
  assert.equal(unavailable.available, false);
  assert.equal(f.state.analysisCalls, 0);
  assert.equal(f.db.prepare('SELECT attempts FROM profile_photo_reviews').get().attempts, 0);
  await f.queue.drain();
  assert.equal(f.state.healthCalls, 1);
  assert.equal((await f.request('/me/photo-review', { bearer })).data.pending, 1);
  f.state.offline = false;
  f.advance();
  assert.equal((await f.queue.drain()).processed, 1);
  assert.equal(f.db.prepare('SELECT status FROM profile_photo_reviews').get().status, 'approved');
  assert.equal((await f.request('/me/photo-review', { bearer })).data.pending, 0);
  assert.ok(f.state.urls.every((url) => url.startsWith('http://127.0.0.1:8181/')));
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
});

test('starting the worker drains pending work and closing it prevents subsequent analysis', async (t) => {
  const f = await fixture(t);
  f.queued('first', [safe]);
  f.queue.start();
  await Promise.resolve();
  await f.queue.drain();
  assert.equal(f.db.prepare('SELECT status FROM profile_photo_reviews').get().status, 'approved');
  await f.queue.close();
  f.queued('second', [third]);
  await f.queue.drain();
  assert.equal(f.state.analysisCalls, 1);
  assert.equal(f.db.prepare("SELECT status FROM profile_photo_reviews WHERE user_id='second'").get().status, 'pending');
});

test('rejected and uncertain photos are hidden in every public profile, not erased from the owner or registration originals', async (t) => {
  for (const verdict of ['rejected', 'review']) await t.test(verdict, async (t) => {
    const f = await fixture(t);
    const bearer = f.queued('target', [flagged, safe]);
    const viewer = seed(f.db, 'viewer', []);
    f.state.verdicts.set(flagged, verdict);
    const before = f.db.prepare("SELECT photo,community_json FROM users WHERE id='target'").get();
    await f.queue.drain();
    const user = f.db.prepare("SELECT * FROM users WHERE id='target'").get();
    assert.equal(user.photo, before.photo);
    assert.equal(user.community_json, before.community_json);
    assert.equal(user.moderation_status, 'active');
    assert.equal(publicProfile(user).photo, safe);
    assert.deepEqual(publicProfile(user).community.photos, [safe]);
    assert.deepEqual(ownProfile(user).community.photos, [flagged, safe]);
    assert.equal(ownProfile(user).photoReview[verdict], 1);
    assert.equal(publicProfile(user).photoReview, undefined);
    assert.deepEqual((await f.request('/people/target', { bearer: viewer })).data.community.photos, [safe]);
    const old = (await f.request('/profiles?gender=todos', { bearer: viewer })).data.find((p) => p.id === 'target');
    assert.deepEqual(old.community.photos, [safe]);
    const feed = (await f.request('/community/profiles?gender=todos', { bearer: viewer })).data.profiles.find((p) => p.id === 'target');
    assert.deepEqual(feed.community.photos, [safe]);
    f.db.prepare('INSERT INTO matches VALUES(?,?,?,?)').run('chat', 'target', 'viewer', Date.now());
    assert.equal((await f.request('/conversations/chat', { bearer: viewer })).data.profile.photo, safe);
    assert.deepEqual((await f.request('/me', { bearer })).data.community.photos, [flagged, safe]);
    f.db.prepare('INSERT INTO blocks VALUES(?,?)').run('viewer', 'target');
    const blocked = await f.request('/me/blocked', { bearer: viewer });
    assert.equal(blocked.data[0].photo, safe);
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM moderation_audit').get().n, 0);
  });
});

test('reordering and text-only edits cannot expose a hidden photo; replacing it drops only its obsolete job', async (t) => {
  const f = await fixture(t);
  const bearer = f.queued('target', [flagged, safe]);
  f.state.verdicts.set(flagged, 'rejected');
  await f.queue.drain();
  f.state.offline = true;
  const reordered = await f.request('/me/community', { bearer, method: 'PUT', body: { photos: [safe, flagged] } });
  assert.equal(reordered.status, 200);
  let user = f.db.prepare("SELECT * FROM users WHERE id='target'").get();
  assert.deepEqual(publicProfile(user).community.photos, [safe]);
  const edited = await f.request('/me', { bearer, method: 'PUT', body: { ...ownProfile(user), bio: 'Otra presentación sin cambiar mis fotos.' } });
  assert.equal(edited.status, 200);
  user = f.db.prepare("SELECT * FROM users WHERE id='target'").get();
  assert.deepEqual(publicProfile(user).community.photos, [safe]);
  f.state.offline = false;
  assert.equal((await f.request('/me/community', { bearer, method: 'PUT', body: { photos: [safe, third] } })).status, 200);
  assert.equal(f.db.prepare('SELECT 1 FROM profile_photo_reviews WHERE photo_hash=?').get(photoFingerprint(flagged)), undefined);
  assert.deepEqual(publicProfile(f.db.prepare("SELECT * FROM users WHERE id='target'").get()).community.photos, [safe, third]);
});

test('optional unconfigured moderation is not counted as a completed registration analysis', async (t) => {
  const f = await fixture(t);
  const photos = createPhotoModeration(f.db, { url: '', token: '', required: false });
  const result = await photos.checkRegistration([safe]);
  assert.deepEqual(result, { checked: false });
  assert.deepEqual(await photos.checkRegistration([]), { checked: true });
  seed(f.db, 'unconfigured', [safe]);
  f.queue.enqueueRegistration('unconfigured', [safe], result);
  assert.equal(f.db.prepare('SELECT status FROM profile_photo_reviews').get().status, 'pending');
});

test('a later automatic or human denial invalidates the old approval cache instead of allowing a cached reupload', async (t) => {
  const f = await fixture(t);
  f.queued('target', [safe]);
  const photos = createPhotoModeration(f.db, f.config);
  await photos.check([safe]);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 1);
  f.state.verdicts.set(safe, 'rejected');
  await f.queue.drain();
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
  await assert.rejects(photos.check([safe]), { code: 'PHOTO_REJECTED' });
  f.state.verdicts.set(safe, 'approved');
  await photos.check([safe]);
  const item = f.db.prepare('SELECT id FROM profile_photo_reviews').get();
  f.db.exec('BEGIN IMMEDIATE');
  f.queue.decide(item.id, f.queue.preview(item.id).version, 'rejected');
  f.db.exec('COMMIT');
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
});

test('a profile edit during inference cancels the removed reference and cannot hide a replacement photo', async (t) => {
  const f = await fixture(t, { batchSize: 1 });
  const bearer = f.queued('target', [safe, flagged, third]);
  const entered = deferred(), release = deferred();
  let analyzing;
  f.state.onAnalysis = async (body) => {
    analyzing = body.photos[0].image;
    entered.resolve(); await release.promise;
    return Response.json({ policy: body.policy, results: body.photos.map((p) => ({ id: p.id, verdict: 'rejected' })) });
  };
  const running = f.queue.drain();
  try {
    await entered.promise;
    const remaining = [safe, flagged, third].filter((value) => value !== analyzing);
    assert.equal((await f.request('/me/community', { bearer, method: 'PUT', body: { photos: remaining } })).status, 200);
  } finally { release.resolve(); }
  await running;
  const user = f.db.prepare("SELECT * FROM users WHERE id='target'").get();
  assert.equal(publicProfile(user).community.photos.length, 2);
  assert.equal(ownProfile(user).photoReview.rejected, 0);
  assert.equal(f.db.prepare('SELECT 1 FROM profile_photo_reviews WHERE photo_hash=?').get(photoFingerprint(analyzing)), undefined);
});

test('account deletion while inference is pending removes jobs and discards the late result', async (t) => {
  const f = await fixture(t);
  const bearer = f.queued('target', [safe]);
  const entered = deferred(), release = deferred();
  f.state.onAnalysis = async (body) => {
    entered.resolve(); await release.promise;
    return Response.json({ policy: body.policy, results: body.photos.map((p) => ({ id: p.id, verdict: 'rejected' })) });
  };
  const running = f.queue.drain();
  try {
    await entered.promise;
    assert.equal((await f.request('/me', { bearer, method: 'DELETE' })).status, 200);
  } finally { release.resolve(); }
  await running;
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM profile_photo_reviews').get().n, 0);
  assert.equal(f.db.prepare("SELECT id FROM users WHERE id='target'").get(), undefined);
});

test('shared leases prevent parallel workers and recover a crashed/stalled worker without applying its old verdict', async (t) => {
  const f = await fixture(t);
  f.queued('target', [safe]);
  const second = f.otherQueue();
  const entered = deferred(), release = deferred();
  f.state.onAnalysis = async (body, call) => {
    if (call === 0) { entered.resolve(); await release.promise; }
    return Response.json({ policy: body.policy, results: body.photos.map((p) => ({
      id: p.id, verdict: call === 0 ? 'rejected' : 'approved',
    })) });
  };
  const first = f.queue.drain();
  try {
    await entered.promise;
    assert.equal((await second.drain()).processed, 0);
    assert.equal(f.state.analysisCalls, 1);
    f.advance(121_000);
    assert.equal((await second.drain()).processed, 1);
  } finally { release.resolve(); }
  await first;
  const item = f.db.prepare('SELECT * FROM profile_photo_reviews').get();
  assert.equal(item.status, 'approved');
  assert.equal(item.hidden, 0);
  assert.equal(item.attempts, 2);
});

test('malformed responses, policy mismatch and authentication failures never approve or reject a queued photo', async (t) => {
  const f = await fixture(t);
  f.queued('target', [safe]);
  for (const response of [
    () => Response.json({ ready: true, policy: 'other-policy' }),
    () => new Response('{}', { status: 401 }),
    () => Response.json({ ready: false, policy: 'nudity-v1' }),
  ]) {
    f.state.healthResponse = response;
    f.advance(3600_000);
    assert.equal((await f.queue.drain()).available, false);
  }
  assert.equal(f.state.analysisCalls, 0);
  f.state.healthResponse = undefined;
  f.state.onAnalysis = async () => Response.json({ policy: 'nudity-v1', results: [] });
  f.advance(3600_000);
  await f.queue.drain();
  const item = f.db.prepare('SELECT * FROM profile_photo_reviews').get();
  assert.equal(item.status, 'pending');
  assert.equal(item.last_error, 'invalid-response');
  assert.equal(item.hidden, 0);
  assert.equal(item.checked_at, null);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM photo_moderation_cache').get().n, 0);
});

test('admin photo lists contain only metadata; private inspection/decisions need permissions, CSRF and reauthentication', async (t) => {
  const f = await fixture(t);
  const bearer = f.queued('target', [safe]);
  const item = f.db.prepare('SELECT id FROM profile_photo_reviews').get();
  const path = '/admin/photo-reviews/' + item.id;
  const analyst = await f.admin('analyst');
  assert.equal((await f.request('/admin/photo-reviews', analyst)).status, 403);
  assert.equal((await f.request('/admin/photo-reviews', { bearer, headers: { Origin: origin } })).status, 401);
  const support = await f.admin('support', true);
  const listed = await f.request('/admin/photo-reviews?status=all', support);
  assert.equal(listed.status, 200);
  assert.doesNotMatch(JSON.stringify(listed.data), /data:image|Bearer|secret_ciphertext/);
  assert.ok(!JSON.stringify(listed.data).includes(token));
  assert.equal((await f.request(path + '/preview', { cookie: support.cookie, headers: support.headers, body: { password } })).status, 403);
  assert.equal((await f.request(path + '/preview', { ...support, body: { password }, headers: { Origin: 'https://localhost' } })).status, 403);
  assert.equal((await f.request(path + '/preview', { ...support, body: { password } })).status, 403);
  f.advance(30_000);
  const preview = await f.request(path + '/preview', {
    ...support, body: { password, code: totpAt(support.secret, f.now()) },
  });
  assert.equal(preview.status, 200);
  assert.equal(preview.data.image, safe);
  const decision = { password, reason: 'Benign fixture confirmed', verdict: 'approved', version: preview.data.version };
  assert.equal((await f.request(path + '/decision', { ...support, body: decision })).status, 403);
  f.advance(30_000);
  assert.equal((await f.request(path + '/decision', {
    ...support, body: { ...decision, code: totpAt(support.secret, f.now()) },
  })).status, 200);
  assert.equal(f.db.prepare('SELECT source FROM profile_photo_reviews').get().source, 'manual');
  const audit = JSON.stringify(f.db.prepare("SELECT * FROM admin_audit WHERE action LIKE 'photo_review%'").all());
  assert.ok(!audit.includes(safe));
  assert.ok(!audit.includes(token));
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM admin_audit WHERE action='photo_review_approved'").get().n, 1);
});

test('an explicit human decision wins over a model result and is not reopened by a requested reanalysis', async (t) => {
  const f = await fixture(t);
  f.queued('target', [safe]);
  const support = await f.admin('support');
  const entered = deferred(), release = deferred();
  f.state.onAnalysis = async (body) => {
    entered.resolve(); await release.promise;
    return Response.json({ policy: body.policy, results: body.photos.map((p) => ({ id: p.id, verdict: 'approved' })) });
  };
  const running = f.queue.drain();
  try {
    await entered.promise;
    const id = f.db.prepare('SELECT id FROM profile_photo_reviews').get().id;
    const preview = await f.request('/admin/photo-reviews/' + id + '/preview', { ...support, body: { password } });
    const verdict = await f.request('/admin/photo-reviews/' + id + '/decision', {
      ...support, body: { password, reason: 'Human fixture denial', verdict: 'rejected', version: preview.data.version },
    });
    assert.equal(verdict.status, 200);
    assert.equal((await f.request('/admin/photo-reviews/' + id + '/decision', {
      ...support, body: { password, reason: 'Stale version fixture', verdict: 'approved', version: preview.data.version },
    })).status, 409);
  } finally { release.resolve(); }
  await running;
  assert.equal(f.db.prepare('SELECT status FROM profile_photo_reviews').get().status, 'rejected');
  assert.equal(publicProfile(f.db.prepare("SELECT * FROM users WHERE id='target'").get()).photo, '');
  const requeued = await f.request('/admin/users/target/photo-review', {
    ...support, body: { password, reason: 'Preserve human decision' },
  });
  assert.equal(requeued.status, 200);
  assert.equal(requeued.data.queued, 0);
  assert.equal(f.db.prepare('SELECT source FROM profile_photo_reviews').get().source, 'manual');
});

test('the queue and a crashed lease survive reopening SQLite; no existing account or original photo is rewritten', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-photo-queue-'));
  const filename = join(directory, 'fixture.sqlite');
  let db, queue;
  try {
    let time = Date.now();
    db = openDatabase(filename);
    seed(db, 'target', [safe]);
    const makePhotos = () => createPhotoModeration(db, {
      url: 'http://127.0.0.1:8181/v1/moderate', token, required: true,
      fetch: async (_url, request) => request.method === 'GET'
        ? Response.json({ ready: true, policy: 'nudity-v1' })
        : Response.json({ policy: 'nudity-v1', results: JSON.parse(request.body).photos.map((p) => ({ id: p.id, verdict: 'approved' })) }),
    });
    queue = createPhotoReview(db, makePhotos(), { now: () => time });
    db.exec('BEGIN IMMEDIATE'); queue.enqueueRegistration('target', [safe], { checked: false }); db.exec('COMMIT');
    db.prepare("UPDATE profile_photo_reviews SET status='processing',lease_token='crashed',lease_until=?,attempts=1").run(time + 90_000);
    db.prepare("UPDATE photo_review_worker SET lease_token='crashed',lease_until=?").run(time + 120_000);
    const original = JSON.stringify(db.prepare("SELECT id,email,name,photo,community_json FROM users WHERE id='target'").get());
    await queue.close(); db.close();
    db = openDatabase(filename);
    time += 121_000;
    queue = createPhotoReview(db, makePhotos(), { now: () => time });
    assert.equal((await queue.drain()).processed, 1);
    assert.equal(finiteCount(db), 1);
    assert.equal(JSON.stringify(db.prepare("SELECT id,email,name,photo,community_json FROM users WHERE id='target'").get()), original);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    await queue?.close();
    try { db?.close(); } catch {}
    await rm(directory, { recursive: true, force: true });
  }
});
function finiteCount(db) {
  return db.prepare("SELECT count(*) AS n FROM profile_photo_reviews WHERE status='approved'").get().n;
}

test('the private HTTP health and inference contract works without exposing the token to public APIs', async (t) => {
  let requests = 0;
  const server = createServer(async (req, res) => {
    requests++;
    assert.equal(req.headers.authorization, 'Bearer ' + token);
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/health') { res.end(JSON.stringify({ ready: true, policy: 'nudity-v1' })); return; }
    assert.equal(req.url, '/v1/moderate');
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks));
    res.end(JSON.stringify({ policy: body.policy, results: body.photos.map((p) => {
      assert.equal(p.id, photoFingerprint(p.image)); return { id: p.id, verdict: 'approved' };
    }) }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const db = openDatabase(':memory:');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); db.close(); });
  const photos = createPhotoModeration(db, {
    url: `http://127.0.0.1:${server.address().port}/v1/moderate`, token, required: true,
  });
  assert.equal((await photos.health()).available, true);
  assert.equal((await photos.inspectQueued(safe)).verdict, 'approved');
  assert.equal(requests, 2);
});
