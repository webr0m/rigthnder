import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync, mkdtempSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { runInNewContext } from 'node:vm';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { isIosDevice } from '../src/ios-pwa.mjs';

test('PWA login uses HttpOnly sessions and keeps ordinary landing-page API access closed', async (t) => {
  const dist = mkdtempSync(join(tmpdir(), 'onlyfachos-pwa-'));
  cpSync('public', dist, { recursive: true });
  t.after(() => rmSync(dist, { recursive: true, force: true }));
  const db = openDatabase(':memory:');
  const origin = 'https://onlyfachos.webrom.cc';
  const server = createApp(db, {
    origins: origin,
    recoveryMailer: null,
    distDirectory: dist,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const agent of ['Mozilla/5.0 Windows NT 10.0', 'Mozilla/5.0 Linux Android 15', 'node']) {
    assert.equal((await fetch(base + '/ios/', { headers: { 'User-Agent': agent } })).status, 403);
    assert.equal(
      (
        await fetch(base + '/api/me', {
          headers: { 'User-Agent': agent, 'X-OnlyFachos-PWA': 'ios' },
        })
      ).status,
      403,
    );
  }
  const request = (path, { body, cookie, pwa = true } = {}) =>
    fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
        Origin: origin,
        'Content-Type': 'application/json',
        ...(pwa ? { 'X-OnlyFachos-PWA': 'ios' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body && JSON.stringify(body),
    });
  const registered = await request('/api/auth/register', {
    body: {
      name: 'PWA user',
      bio: 'Me gusta descubrir lugares nuevos.',
      email: 'pwa@example.test',
      password: 'OnlyFachos-test-2026',
      birthdate: '1995-01-01',
      gender: 'mujer',
      city: 'Santiago',
      terms: true,
      valuesConsent: true,
    },
  });
  assert.equal(registered.status, 201);
  const cookie = registered.headers.get('set-cookie').match(/rigthnder_session=[^;]+/)[0];
  assert.match(registered.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await request('/api/me', { cookie })).status, 200);
  assert.equal((await request('/api/me', { cookie, pwa: false })).status, 403);
  const activated = await request('/api/me/affiliate', { cookie, body: {} });
  assert.equal(activated.status, 200);
  assert.match((await activated.json()).code, /^[A-Za-z0-9_-]{22}$/);
  assert.equal((await request('/api/pwa/ads')).status, 200);
  const manifest = await fetch(base + '/manifest.webmanifest');
  assert.equal(manifest.headers.get('cache-control'), 'no-cache');
  const data = await manifest.json();
  assert.equal(data.start_url, '/ios/');
  assert.equal(data.scope, '/ios/');
  assert.equal(data.display, 'standalone');
  const worker = await fetch(base + '/push-sw.js');
  assert.equal(worker.headers.get('cache-control'), 'no-store');
  assert.equal(worker.headers.get('cloudflare-cdn-cache-control'), 'no-store');
  for (const icon of data.icons.filter((icon) => icon.type === 'image/png'))
    assert.equal((await fetch(base + icon.src)).status, 200);
});

test('Advertica serves the configured tag in a separate frame with scoped CSP', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'onlyfachos-advertica-'));
  const tagFile = join(directory, 'banner.html');
  writeFileSync(tagFile, '<div id="provider-fixture">Fixture banner</div>');
  const db = openDatabase(':memory:');
  const server = createApp(db, { advertica: { tagFile } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base + '/api/pwa/ads').then((r) => r.json())).enabled, true);
  const ad = await fetch(base + '/ios/advertica', { headers: { 'User-Agent': 'iPhone' } });
  assert.match(await ad.text(), /Fixture banner/);
  assert.equal(ad.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(ad.headers.get('content-security-policy'), /frame-ancestors 'self'/);
  assert.match(ad.headers.get('content-security-policy'), /worker-src 'none'/);
  const shell = await fetch(base + '/ios/', { headers: { 'User-Agent': 'iPhone' } });
  assert.equal(shell.headers.get('x-frame-options'), 'DENY');
});

test('PWA offline fallback handles failed navigations and leaves private API requests network-only', async () => {
  const listeners = {};
  const offline = { offline: true };
  runInNewContext(readFileSync('public/push-sw.js', 'utf8'), {
    URL,
    fetch: async () => {
      throw Error('offline');
    },
    caches: { match: async () => offline },
    self: {
      addEventListener: (name, listener) => {
        listeners[name] = listener;
      },
    },
  });
  let response;
  listeners.fetch({
    request: { mode: 'navigate', url: 'https://onlyfachos.example/ios/' },
    respondWith: (promise) => {
      response = promise;
    },
  });
  assert.equal(await response, offline);
  response = undefined;
  listeners.fetch({
    request: { mode: 'cors', url: 'https://onlyfachos.example/api/me' },
    respondWith: (promise) => {
      response = promise;
    },
  });
  assert.equal(response, undefined);
});

test('iPad desktop mode needs touch support while Mac and Android are excluded', () => {
  assert.equal(
    isIosDevice({ userAgent: 'Mozilla/5.0 iPhone', platform: 'iPhone', maxTouchPoints: 5 }),
    true,
  );
  assert.equal(
    isIosDevice({ userAgent: 'Mozilla/5.0 Macintosh', platform: 'MacIntel', maxTouchPoints: 5 }),
    true,
  );
  assert.equal(
    isIosDevice({ userAgent: 'Mozilla/5.0 Macintosh', platform: 'MacIntel', maxTouchPoints: 0 }),
    false,
  );
  assert.equal(
    isIosDevice({ userAgent: 'Mozilla/5.0 Linux Android', platform: 'Linux', maxTouchPoints: 5 }),
    false,
  );
});
