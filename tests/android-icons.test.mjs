import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const res = new URL('../android/app/src/main/res/', import.meta.url);
test('installed launcher uses the official adaptive vector and themed mask', async () => {
  for (const name of ['ic_launcher', 'ic_launcher_round']) {
    const xml = await readFile(new URL(`mipmap-anydpi-v26/${name}.xml`, res), 'utf8');
    assert.match(xml, /<foreground android:drawable="@drawable\/ic_launcher_foreground"/);
    assert.match(xml, /<monochrome android:drawable="@drawable\/ic_launcher_monochrome"/);
    assert.doesNotMatch(xml, /@mipmap\/ic_launcher_foreground/);
  }
});

test('adaptive and monochrome paths come from the official OnlyFachos icon', async () => {
  const source = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8');
  const paths = [...source.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(paths.length, 2);
  for (const variant of ['foreground', 'monochrome']) {
    const xml = await readFile(new URL(`drawable-v24/ic_launcher_${variant}.xml`, res), 'utf8');
    for (const path of paths) assert.ok(xml.includes(path));
    assert.match(xml, /android:scaleX="0.66"/);
    if (variant === 'monochrome') assert.match(xml, /android:fillType="evenOdd"/);
  }
});

test('all Android foreground densities contain the gold mark inside the safe zone, not Capacitor', async () => {
  for (const [density, size] of [
    ['mdpi', 108], ['hdpi', 162], ['xhdpi', 216], ['xxhdpi', 324], ['xxxhdpi', 432],
  ]) {
    const path = new URL(`mipmap-${density}/ic_launcher_foreground.png`, res);
    const { data, info } = await sharp(await readFile(path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, size);
    assert.equal(info.height, size);
    let gold = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      if (data[p + 3] <= 16) continue;
      assert.ok(Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) <= size * 33 / 108 + 1);
      assert.ok(!(data[p + 2] > 100 && data[p + 2] > data[p] + 30), 'Capacitor blue must not remain');
      if (data[p] > 200 && data[p + 1] > 150 && data[p + 2] < 40) gold++;
    }
    assert.ok(gold > size * size * 0.05, 'Official gold mark must be present');
  }
});

test('legacy launcher icons retain the official artwork and expected density sizes', async () => {
  const source = await readFile(new URL('../public/icon.svg', import.meta.url));
  for (const [density, size] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    const expected = await sharp(source).resize(size, size).ensureAlpha().raw().toBuffer();
    const normal = await sharp(await readFile(new URL(`mipmap-${density}/ic_launcher.png`, res))).ensureAlpha().raw().toBuffer();
    assert.deepEqual(normal, expected);
    const round = await sharp(await readFile(new URL(`mipmap-${density}/ic_launcher_round.png`, res))).metadata();
    assert.equal(round.width, size);
    assert.equal(round.height, size);
  }
});
