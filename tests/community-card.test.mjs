import { test } from 'node:test';
import assert from 'node:assert/strict';
import { communityCardContent } from '../src/community-card.mjs';

test('card labels follow the profile owner and leave stored profile data intact', () => {
  const profile = {
    gender: 'mujer',
    community: {
      current: 'Libertario',
      faith: 'Sí',
      denomination: 'Ortodoxo',
      children: 'Ya tengo',
      party: 'Dato existente',
      years: '+10 años',
      languages: [{ language: 'Español' }],
    },
  };
  const before = structuredClone(profile);
  assert.deepEqual(communityCardContent(profile).facts, [
    ['FE', 'Ortodoxa'],
    ['HIJOS', 'Tiene'],
    ['SE DEFINE', 'Libertaria'],
  ]);
  assert.deepEqual(profile, before);
  assert.equal(communityCardContent({ ...profile, gender: 'hombre' }).facts[2][1], 'Libertario');
});

test('hidden faith never reveals a denomination, and missing optional data stays empty', () => {
  const hidden = communityCardContent({ community: { faith: '', denomination: 'Católico' } });
  assert.equal(hidden.facts[0][1], '');
  assert.deepEqual(hidden.consumption, []);
  assert.equal(communityCardContent({ community: { faith: 'No' } }).facts[0][1], 'No creyente');
  assert.equal(communityCardContent({ community: { faith: 'Sí' } }).facts[0][1], 'Creyente');
});

test('watching combines existing creators and streamers without duplicates or losing entries', () => {
  const community = {
    streamers: ['Mises TV', 'La Cofradía'],
    creators: ['mises  tv', 'Agricultura', 'Nombre propio'],
    authors: ['Hayek'],
    artists: ['Luis Miguel'],
  };
  assert.deepEqual(communityCardContent({ community }).consumption, [
    ['VE', ['Mises TV', 'La Cofradía', 'Agricultura', 'Nombre propio']],
    ['LEE', ['Hayek']],
    ['ESCUCHA', ['Luis Miguel']],
  ]);
  assert.equal(community.creators.length, 3);
});
