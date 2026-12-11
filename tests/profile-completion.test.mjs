import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileCompletion, extrasProfileUpdate } from '../src/profile-completion.mjs';

test('completion recognizes creators and suggests a real missing section without requiring political or religious data', () => {
  const user = {
    name: 'Persona',
    gender: 'mujer',
    bio: 'Hola',
    city: 'Santiago',
    occupation: 'Trabajo',
    intention: 'Conocer personas',
    community: {
      photos: ['a', 'b', 'c'],
      debate: 'Música',
      creators: ['Creador'],
      languages: [{ language: 'Español', level: 'Nativo' }],
    },
  };
  assert.deepEqual(profileCompletion(user), { percent: 100, next: null });
  assert.deepEqual(
    profileCompletion({ ...user, community: { ...user.community, languages: [] } }),
    {
      percent: 90,
      next: { label: 'Agrega los idiomas que hablas', section: 'extras' },
    },
  );
});

test('editing extras preserves all other profile data and a historical trip count until the list changes', () => {
  const user = {
    name: 'Persona',
    photo: 'actual',
    intention: 'Una relación',
    community: {
      photos: ['a', 'b'],
      current: 'Libertario',
      faith: 'Sí',
      denomination: 'Católico',
      sensitiveConsent: true,
      party: 'Dato anterior',
      debate: 'Libros',
      streamers: ['Mises TV'],
      countryCount: 8,
      countries: ['Chile'],
      languages: [],
    },
  };
  const before = structuredClone(user);
  const result = extrasProfileUpdate(
    user,
    { languages: [{ language: ' Inglés ', level: 'Intermedio' }], countries: ['Chile'] },
    false,
  );
  assert.equal(result.community.countryCount, 8);
  assert.deepEqual(result.community.languages, [{ language: 'Inglés', level: 'Intermedio' }]);
  for (const key of [
    'photos',
    'current',
    'faith',
    'denomination',
    'sensitiveConsent',
    'party',
    'debate',
    'streamers',
  ])
    assert.deepEqual(result.community[key], user.community[key]);
  assert.deepEqual(user, before);
  assert.equal(
    extrasProfileUpdate(user, { languages: [], countries: ['Chile', 'Argentina'] }, true).community
      .countryCount,
    2,
  );
  assert.equal(
    extrasProfileUpdate(user, { languages: [], countries: [] }, true).community.countryCount,
    0,
  );
});
