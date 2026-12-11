import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergedWatching } from '../src/watching.mjs';

test('merged watching keeps the first value and drops case or whitespace duplicates', () => {
  assert.deepEqual(
    mergedWatching(['Mises TV', 'La Cofradía'], ['mises  tv', 'Agricultura', 'Nombre propio']),
    ['Mises TV', 'La Cofradía', 'Agricultura', 'Nombre propio'],
  );
});

test('merged watching ignores empty entries and preserves streamers before creators', () => {
  assert.deepEqual(mergedWatching(['', 'La Cofradía'], ['', 'La Cofradía', 'Tren del Mame']), [
    'La Cofradía',
    'Tren del Mame',
  ]);
  assert.deepEqual(mergedWatching(), []);
  assert.deepEqual(mergedWatching(['Solo streamer'], []), ['Solo streamer']);
});

test('merged watching does not mutate the stored lists', () => {
  const streamers = ['Mises TV'];
  const creators = ['mises tv', 'Otra creadora'];
  assert.deepEqual(mergedWatching(streamers, creators), ['Mises TV', 'Otra creadora']);
  assert.deepEqual(streamers, ['Mises TV']);
  assert.deepEqual(creators, ['mises tv', 'Otra creadora']);
});
