import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const cliRequire = createRequire(require.resolve('@capacitor/cli/package.json'));

test('Capacitor can extract templates with the patched tar dependency', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'onlyfachos-template-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const source = join(directory, 'source');
  const destination = join(directory, 'destination');
  const archive = join(directory, 'template.tar.gz');
  mkdirSync(source);
  writeFileSync(join(source, 'template.txt'), 'OnlyFachos native template');
  await cliRequire('tar').create({ gzip: true, file: archive, cwd: source }, ['template.txt']);
  await cliRequire('./dist/util/template.js').extractTemplate(archive, destination);
  assert.equal(
    readFileSync(join(destination, 'template.txt'), 'utf8'),
    'OnlyFachos native template',
  );
});

test('Capacitor cleanup can use the patched glob and minimatch dependencies', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'onlyfachos-cleanup-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(join(directory, 'remove.tmp'), '');
  writeFileSync(join(directory, 'keep.txt'), '');
  await cliRequire('rimraf').rimraf('*.tmp', { glob: { cwd: directory, absolute: true } });
  assert.equal(existsSync(join(directory, 'remove.tmp')), false);
  assert.equal(existsSync(join(directory, 'keep.txt')), true);
});

test('Capacitor subprocesses preserve quoted arguments with patched cross-spawn', () => {
  const subprocessRequire = createRequire(cliRequire.resolve('@ionic/utils-subprocess'));
  const result = subprocessRequire('cross-spawn').sync(
    process.execPath,
    ['-e', 'process.stdout.write(process.argv[1])', 'OnlyFachos "quoted" path with spaces'],
    { encoding: 'utf8' },
  );
  assert.ok(!result.error, result.error?.message);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, 'OnlyFachos "quoted" path with spaces');
});
