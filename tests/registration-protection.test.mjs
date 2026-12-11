import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createRegistrationProtection, canonicalRegistrationEmail } from '../server/registration-protection.mjs';
import { captchaMessage } from '../src/registration-captcha.mjs';

const account = {
  bio: 'Mi curiosidad por aprender.',
  name: 'Protected account', birthdate: '1995-01-01', gender: 'mujer', city: 'Santiago',
  password: 'Protected-registration-2026!', terms: true, valuesConsent: true,
};
async function fixture(t, overrides = {}) {
  const db = openDatabase(':memory:');
  const state = { calls: 0, response: {}, unavailable: false };
  const fetch = async (_url, options) => {
    state.calls++;
    const body = JSON.parse(options.body);
    assert.equal(body.secret, 'test-private-secret');
    if (state.unavailable) throw Error('Private upstream details must not escape');
    return Response.json({
      success: true, action: 'register', hostname: 'onlyfachos.example',
      cdata: body.response.replace(/^token:/, ''), challenge_ts: new Date().toISOString(),
      ...state.response,
    });
  };
  const config = {
    enabled: true, siteKey: 'test-public-key', secretKey: 'test-private-secret',
    publicUrl: 'https://onlyfachos.example', hostnames: ['onlyfachos.example'],
    attemptsHourly: 100, attemptsDaily: 100, challengesHourly: 100, fetch, ...overrides,
  };
  const app = createApp(db, { registrationProtection: config });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(path, body, headers = {}) {
    const response = await globalThis.fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body && JSON.stringify(body),
    });
    return response;
  }
  async function proof(email) {
    const response = await request('/api/auth/registration-challenge', { email });
    assert.equal(response.status, 200);
    const challenge = await response.json();
    return { ticket: challenge.ticket, token: 'token:' + challenge.ticket };
  }
  return { db, state, config, base, request, proof };
}

test('Turnstile is verified server-side for email registration and tokens cannot be replayed', async (t) => {
  const f = await fixture(t);
  const email = 'secure@example.test';
  assert.equal((await f.request('/api/auth/register', { ...account, email })).status, 403);
  const registrationProof = await f.proof(email);
  const created = await f.request('/api/auth/register', { ...account, email, registrationProof });
  assert.equal(created.status, 201);
  assert.equal(f.state.calls, 1);
  assert.equal((await f.request('/api/auth/register', { ...account, email, registrationProof })).status, 403);
  const other = await f.proof('other@example.test');
  assert.equal((await f.request('/api/auth/register', {
    ...account, email: 'other@example.test', registrationProof: { ...other, token: registrationProof.token },
  })).status, 403);
  assert.equal(f.state.calls, 1);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 1);
});

test('wrong action, host, nonce, expiry, email or honeypot never create an account', async (t) => {
  const f = await fixture(t);
  for (const [i, response] of [
    { success: false }, { action: 'login' }, { hostname: 'attacker.example' },
    { cdata: 'wrong-ticket' }, { challenge_ts: new Date(Date.now() - 301000).toISOString() },
    { challenge_ts: 'invalid' }, { challenge_ts: new Date(Date.now() + 60000).toISOString() },
    { challenge_ts: { toString: null } }, { hostname: 123 },
  ].entries()) {
    const email = `invalid-${i}@example.test`;
    f.state.response = response;
    const registrationProof = await f.proof(email);
    assert.equal((await f.request('/api/auth/register', { ...account, email, registrationProof })).status, 403);
  }
  f.state.response = {};
  const proof = await f.proof('owner@example.test');
  assert.equal((await f.request('/api/auth/register', {
    ...account, email: 'different@example.test', registrationProof: proof,
  })).status, 403);
  const trap = await f.proof('trap@example.test');
  assert.equal((await f.request('/api/auth/register', {
    ...account, email: 'trap@example.test', registrationProof: trap, website: 'https://spam.example',
  })).status, 403);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 0);
});

test('parallel reuse is stopped locally even before Cloudflare converges on redemption', async (t) => {
  const f = await fixture(t);
  const email = 'parallel@example.test';
  const registrationProof = await f.proof(email);
  const results = await Promise.all([1, 2].map(() =>
    f.request('/api/auth/register', { ...account, email, registrationProof })));
  assert.deepEqual(results.map((response) => response.status).sort(), [201, 403]);
  assert.equal(f.state.calls, 1);
});

test('an empty introduction is rejected before consuming the CAPTCHA proof', async (t) => {
  const f = await fixture(t);
  const email = 'introduction-before-captcha@example.test';
  const registrationProof = await f.proof(email);
  const missing = await f.request('/api/auth/register', {
    ...account, bio: ' \n ', email, registrationProof,
  });
  assert.equal(missing.status, 400);
  assert.match((await missing.json()).error, /Qué te hace diferente/);
  assert.equal(f.state.calls, 0);
  assert.equal((await f.request('/api/auth/register', {
    ...account, email, registrationProof,
  })).status, 201);
});

test('invalid tickets still consume the persistent per-email attempt budget', async (t) => {
  const f = await fixture(t, { emailAttemptsHourly: 1 });
  const body = {
    ...account, email: 'email-budget@example.test',
    registrationProof: { ticket: '0'.repeat(64), token: 'invalid-ticket-token' },
  };
  assert.equal((await f.request('/api/auth/register', body)).status, 403);
  assert.equal((await f.request('/api/auth/register', body)).status, 429);
  assert.equal(f.state.calls, 0);
});

test('Google completion has the same CAPTCHA gate and preserves its ticket on rejection', async (t) => {
  const f = await fixture(t);
  const ticket = 'a'.repeat(64);
  const email = 'protected-google@example.test';
  f.db.prepare('INSERT INTO oauth_pending VALUES (?,?,?)').run(
    createHash('sha256').update(ticket).digest('hex'),
    JSON.stringify({ sub: 'protected-google', email }), Date.now() + 60000,
  );
  assert.equal((await f.request('/api/auth/google/complete', { ...account, ticket })).status, 403);
  const registrationProof = await f.proof(email);
  assert.equal((await f.request('/api/auth/google/complete', { ...account, ticket, registrationProof })).status, 201);
});

test('provider outage fails closed without leaking private data', async (t) => {
  const f = await fixture(t);
  f.state.unavailable = true;
  const email = 'unavailable@example.test';
  const response = await f.request('/api/auth/register', {
    ...account, email, registrationProof: await f.proof(email),
  });
  assert.equal(response.status, 503);
  const text = await response.text();
  assert.match(text, /REGISTRATION_SECURITY_UNAVAILABLE/);
  assert.doesNotMatch(text, /test-private-secret|Private upstream/);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 0);
});

test('persistent quotas share both registration paths and ignore forged forwarded IP headers', async (t) => {
  const f = await fixture(t, { accountsDaily: 1 });
  const email = 'one@example.test';
  assert.equal((await f.request('/api/auth/register', {
    ...account, email, registrationProof: await f.proof(email),
  })).status, 201);
  const otherEmail = 'two@example.test';
  const response = await f.request('/api/auth/register', {
    ...account, email: otherEmail, registrationProof: await f.proof(otherEmail),
  }, { 'X-Forwarded-For': '203.0.113.8' });
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get('retry-after')) > 0);
  const renewed = createRegistrationProtection(f.db, f.config);
  const req = { ip: '127.0.0.1' };
  assert.throws(() => renewed.recordAccount(req, 'after-restart@example.test'), { status: 429 });
  const stored = JSON.stringify(f.db.prepare('SELECT * FROM registration_limits').all());
  assert.doesNotMatch(stored, /127\.0\.0\.1|one@example|two@example/);
});

test('attempt limits apply before parsing an abusive body', async (t) => {
  const f = await fixture(t, { attemptsHourly: 1 });
  assert.equal((await f.request('/api/auth/register', { ...account, email: 'attempt@example.test' })).status, 403);
  const response = await globalThis.fetch(f.base + '/api/auth/google/complete', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad-json',
  });
  assert.equal(response.status, 429);
});

test('registration quotas survive reopening SQLite and expire with their window', () => {
  const directory = mkdtempSync(join(tmpdir(), 'onlyfachos-abuse-'));
  const file = join(directory, 'abuse.sqlite');
  let db;
  let now = Date.now();
  const config = { enabled: true, accountsDaily: 1, now: () => now };
  const req = { ip: '2001:db8:abcd:1000::1' };
  try {
    db = openDatabase(file);
    let guard = createRegistrationProtection(db, config);
    guard.recordAccount(req, 'first@example.test');
    db.close();
    db = openDatabase(file);
    guard = createRegistrationProtection(db, config);
    assert.throws(() => guard.recordAccount({ ip: '2001:db8:abcd:1001::2' }, 'other@example.test'), { status: 429 });
    now += 24 * 60 * 60_000;
    assert.doesNotThrow(() => guard.recordAccount(req, 'next-day@example.test'));
  } finally {
    db?.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('production requires configured real Turnstile keys and widget CSP is isolated', async (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  const guard = createRegistrationProtection(db, {
    enabled: true, siteKey: '', secretKey: '', publicUrl: 'https://onlyfachos.example',
  }, true);
  await assert.rejects(guard.verify({ body: {} }, 'x@example.test'), { status: 503 });
  const f = await fixture(t);
  const proof = await f.proof('widget@example.test');
  const response = await f.request('/api/auth/registration-widget?ticket=' + proof.ticket + '&parent=https%3A%2F%2Flocalhost');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-frame-options'), null);
  assert.match(response.headers.get('content-security-policy'), /script-src 'nonce-/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors/);
  const html = await response.text();
  assert.match(html, /challenges.cloudflare.com\/turnstile/);
  assert.doesNotMatch(html, /test-private-secret|widget@example/);
  const blocked = await f.request('/api/auth/registration-widget?ticket=' + proof.ticket + '&parent=https%3A%2F%2Fevil.example');
  assert.equal(blocked.status, 403);
  assert.match((await f.request('/api/options')).headers.get('content-security-policy'), /frame-ancestors 'none'/);
});

test('production exposes no unprotected registration when Turnstile keys are missing', async (t) => {
  const db = openDatabase(':memory:');
  const app = createApp(db, {
    production: true,
    registrationProtection: { enabled: true, siteKey: '', secretKey: '', publicUrl: 'https://onlyfachos.example' },
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const response = await fetch(base + '/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...account, email: 'production@example.test' }),
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'REGISTRATION_SECURITY_UNAVAILABLE');
  const options = await (await fetch(base + '/options')).json();
  assert.deepEqual(options.registrationProtection, { enabled: true, configured: false });
  assert.equal(options.photoModeration.required, true);
});

test('email aliases and iframe messages cannot bypass identity or origin binding', () => {
  assert.equal(canonicalRegistrationEmail('A.B+tag@GoogleMail.com'), 'ab@gmail.com');
  assert.equal(canonicalRegistrationEmail('A.B+tag@example.com'), 'a.b+tag@example.com');
  const frame = {};
  const challenge = { ticket: 't', widgetUrl: 'https://onlyfachos.example/api/auth/registration-widget' };
  const event = { source: frame, origin: 'https://onlyfachos.example',
    data: { type: 'onlyfachos-turnstile', ticket: 't', token: 'token' } };
  assert.deepEqual(captchaMessage(event, frame, challenge), { ticket: 't', token: 'token' });
  assert.equal(captchaMessage({ ...event, origin: 'https://evil.example' }, frame, challenge), undefined);
  assert.equal(captchaMessage({ ...event, source: {} }, frame, challenge), undefined);
  assert.equal(captchaMessage({ ...event, data: { ...event.data, ticket: 'other' } }, frame, challenge), undefined);
  assert.equal(captchaMessage({ ...event, data: { ...event.data, token: null } }, frame, challenge), null);
});
