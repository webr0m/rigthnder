import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { build } from 'esbuild';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { prunePrivateTelemetry } from '../server/privacy-retention.mjs';

test('admin CLI provisions only a private separate account, refuses overwrites and revokes resets', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-admin-cli-'));
  const filename = join(directory, 'app.sqlite');
  const credentials = join(directory, 'private', 'credentials.txt');
  let db = openDatabase(filename);
  const initialUsers = db.prepare('SELECT count(*) AS n FROM users').get().n;
  db.close();
  const cli = (command, destination = credentials) =>
    spawnSync(process.execPath, [resolve('scripts/admin.mjs'), command, 'operator'], {
      encoding: 'utf8',
      env: { ...process.env, DATABASE_PATH: filename, ADMIN_CREDENTIALS_FILE: destination },
    });
  try {
    const created = cli('create');
    assert.equal(created.status, 0, created.stderr);
    const privateText = await readFile(credentials, 'utf8');
    const password = privateText.match(/Contraseña: (.+)/)[1];
    assert.equal(password.length, 32);
    assert.ok(!created.stdout.includes(password));
    db = openDatabase(filename);
    const account = db.prepare("SELECT * FROM admin_accounts WHERE username='operator'").get();
    assert.notEqual(account.password_hash, password);
    assert.match(account.password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
    assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, initialUsers);
    db.prepare('INSERT INTO admin_sessions VALUES(?,?,?,?,?)').run(
      'hash',
      account.id,
      Date.now(),
      Date.now(),
      Date.now() + 3600000,
    );
    db.close();
    assert.notEqual(cli('create').status, 0);
    assert.notEqual(cli('reset').status, 0); // existing file is never overwritten
    assert.equal(await readFile(credentials, 'utf8'), privateText);
    assert.notEqual(cli('reset', resolve('.qa/must-not-write-admin-password.txt')).status, 0);
    assert.equal(cli('reset', join(directory, 'private', 'replacement.txt')).status, 0);
    db = openDatabase(filename);
    assert.equal(db.prepare('SELECT count(*) AS n FROM admin_sessions').get().n, 0);
    assert.notEqual(
      db.prepare('SELECT password_hash FROM admin_accounts').get().password_hash,
      account.password_hash,
    );
    db.close();
    assert.equal(cli('disable').status, 0);
    db = openDatabase(filename);
    assert.equal(db.prepare('SELECT disabled FROM admin_accounts').get().disabled, 1);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    db.close();
    const standalone = join(directory, 'runtime', 'onlyfachos-admin.cjs');
    await build({
      entryPoints: ['scripts/admin.mjs'],
      bundle: true,
      platform: 'node',
      target: 'node24',
      format: 'cjs',
      outfile: standalone,
      logLevel: 'silent',
    });
    const bundled = spawnSync(process.execPath, [standalone, 'reset', 'operator'], {
      cwd: join(directory, 'runtime'),
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_PATH: filename,
        ADMIN_CREDENTIALS_FILE: join(directory, 'private', 'standalone.txt'),
      },
    });
    assert.equal(bundled.status, 0, bundled.stderr);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('web admin is a separate build, with no dependency path into the native application', async () => {
  const base = {
    bundle: true,
    packages: 'external',
    write: false,
    metafile: true,
    format: 'esm',
    outfile: 'test-output.js',
    logLevel: 'silent',
    external: ['/fonts/*', '/marketing/*'],
  };
  const native = await build({ ...base, entryPoints: ['src/main.jsx'] });
  assert.ok(!Object.keys(native.metafile.inputs).some((path) => path.startsWith('admin/')));
  const web = await build({ ...base, entryPoints: ['admin/main.jsx'] });
  assert.ok(
    !Object.keys(web.metafile.inputs).some(
      (path) => path === 'src/App.jsx' || path.includes('useAppPresence'),
    ),
  );
  const config = JSON.parse(await readFile('capacitor.config.json', 'utf8'));
  assert.equal(config.webDir, 'dist');
});

test('web admin HTML and assets have no-store/noindex headers and APIs remain authenticated', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onlyfachos-admin-web-'));
  const db = openDatabase(':memory:');
  let server;
  try {
    await writeFile(
      join(directory, 'index.html'),
      '<!doctype html><title>Private admin login</title>',
    );
    await writeFile(join(directory, 'asset.js'), '/* public shell only */');
    server = createApp(db, { adminDistDirectory: directory }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const path of ['/admin', '/admin/', '/admin/asset.js']) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.match(response.headers.get('x-robots-tag'), /noindex/);
    }
    assert.equal((await fetch(base + '/admin/not-a-page')).status, 404);
    const noBrowser = await fetch(base + '/api/admin/users');
    assert.equal(noBrowser.status, 403);
    assert.equal((await noBrowser.json()).code, 'APP_REQUIRED');
    assert.equal(db.prepare('SELECT count(*) AS n FROM admin_accounts').get().n, 0);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    db.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('privacy maintenance removes expired metadata and activity without deleting accounts', () => {
  const db = openDatabase(':memory:');
  try {
    const now = Date.now();
    const user = 'demo_lucia'; // isolated fixture
    db.prepare('INSERT INTO registration_metadata VALUES(?,?,?,?,?,?,?,?)').run(
      user,
      now - 91 * 86400000,
      '203.0.113.1',
      'fixture',
      null,
      'unavailable',
      'email',
      '{}',
    );
    db.prepare('INSERT INTO app_activity_daily VALUES(?,?,?,?)').run(
      user,
      new Date(now - 90 * 86400000).toISOString().slice(0, 10),
      now,
      now,
    );
    db.prepare('INSERT INTO admin_audit VALUES(?,NULL,?,NULL,?,?)').run(
      'old',
      'user_view',
      now - 181 * 86400000,
      '',
    );
    const count = db.prepare('SELECT count(*) AS n FROM users').get().n;
    prunePrivateTelemetry(db, now);
    for (const table of ['registration_metadata', 'app_activity_daily', 'admin_audit'])
      assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, count);
  } finally {
    db.close();
  }
});
