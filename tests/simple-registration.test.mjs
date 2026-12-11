import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { requiredProfileError, onboardingProfile } from '../src/onboarding-profile.mjs';
import { profileCompletion } from '../src/profile-completion.mjs';

const image = (name) =>
  'data:image/jpeg;base64,' +
  readFileSync(new URL('../public/photos/' + name + '.jpg', import.meta.url)).toString('base64');
const photos = [image('cafe'), image('coast')];
const basic = {
  name: 'Perfil sencillo',
  bio: '  Mi curiosidad por aprender y escuchar.  ',
  birthdate: '1995-01-01',
  community: { photos },
  terms: true,
  valuesConsent: true,
};

async function fixture(t) {
  const db = openDatabase(':memory:');
  const app = createApp(db, { demoEnabled: false });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await app.locals.push.close();
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const request = async (path, body, token, method = body ? 'POST' : 'GET') => {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json() };
  };
  return { db, request };
}

test('minimal email registration, login and later editing preserve unknown optional data', async (t) => {
  const { request, db } = await fixture(t);
  const credentials = { email: 'minimal@example.test', password: 'Minimal-profile-2026!' };
  const created = await request('/auth/register', { ...credentials, ...basic });
  assert.equal(created.status, 201);
  const { user, token } = created.data;
  assert.equal(user.city, '');
  assert.equal(user.gender, '');
  assert.equal(user.bio, basic.bio.trim());
  assert.equal(user.occupation, '');
  assert.deepEqual(user.community.photos, photos);
  assert.deepEqual(user.community.languages, []);
  assert.equal(user.community.sensitiveConsent, false);
  assert.equal(profileCompletion(user).percent, 30);
  assert.equal(profileCompletion({ ...user, intention: 'Conocer personas' }).percent, 30);
  assert.equal(db.prepare('SELECT city,gender FROM users WHERE id=?').get(user.id).gender, '');
  assert.equal((await request('/auth/login', credentials)).status, 200);
  const saved = await request('/me', { ...user, bio: 'Puedo completarlo después.' }, token, 'PUT');
  assert.equal(saved.status, 200);
  assert.equal(saved.data.city, '');
  assert.equal(saved.data.gender, '');
  assert.equal(saved.data.bio, 'Puedo completarlo después.');
  const completed = await request(
    '/me',
    {
      ...saved.data,
      city: 'Santiago',
      gender: 'mujer',
    },
    token,
    'PUT',
  );
  assert.equal(completed.status, 200);
  assert.equal(completed.data.city, 'Santiago');
  assert.equal(completed.data.gender, 'mujer');
});

test('skipping optional steps cannot bypass age, photos, identity, consent or field validation', async (t) => {
  const { request, db } = await fixture(t);
  for (const invalid of [
    { name: '' },
    { bio: undefined },
    { bio: null },
    { bio: '' },
    { bio: ' \t\n ' },
    { bio: 'a'.repeat(201) },
    { bio: 42 },
    { birthdate: '2020-01-01' },
    { birthdate: '1995-02-30' },
    { community: { photos: photos.slice(0, 1) } },
    { community: undefined },
    { community: { photos: ['invalid', photos[1]] } },
    { community: { photos, current: 'Libertario' } },
    { terms: false },
    { valuesConsent: false },
    { gender: 'inventado' },
    { city: 'a'.repeat(61) },
  ]) {
    const response = await request('/auth/register', {
      email: 'invalid@example.test',
      password: 'Minimal-profile-2026!',
      ...basic,
      ...invalid,
    });
    assert.equal(response.status, 400, JSON.stringify(Object.keys(invalid)));
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 0);
});

test('minimal Google registration accepts omitted city and sex without inventing profile data', async (t) => {
  const { request, db } = await fixture(t);
  const ticket = 'f'.repeat(64);
  db.prepare('INSERT INTO oauth_pending VALUES (?,?,?)').run(
    createHash('sha256').update(ticket).digest('hex'),
    JSON.stringify({ email: 'minimal-google@example.test', sub: 'minimal-google-identity' }),
    Date.now() + 60_000,
  );
  for (const invalid of [
    { community: undefined },
    { community: { photos: photos.slice(0, 1) } },
    { birthdate: '2020-01-01' },
    { valuesConsent: false },
    { bio: undefined },
    { bio: '' },
    { bio: ' \t\n' },
    { bio: 'a'.repeat(201) },
  ])
    assert.equal(
      (await request('/auth/google/complete', { ...basic, ticket, ...invalid })).status,
      400,
    );
  assert.equal(db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM oauth_pending').get().n, 1);
  const result = await request('/auth/google/complete', { ...basic, ticket });
  assert.equal(result.status, 201);
  assert.equal(result.data.user.city, '');
  assert.equal(result.data.user.gender, '');
  assert.equal(result.data.user.bio, basic.bio.trim());
  assert.deepEqual(result.data.user.community.photos, photos);
  assert.deepEqual(result.data.user.community.languages, []);
  assert.equal(result.data.user.emailVerified, true);
  assert.equal((await request('/auth/google/complete', { ...basic, ticket })).status, 401);
});

test('unknown cities never count as nearby or satisfy a specified sex filter', async (t) => {
  const { request } = await fixture(t);
  const accounts = [];
  for (let i = 0; i < 2; i++) {
    const result = await request('/auth/register', {
      ...basic,
      email: `near-empty-${i}@example.test`,
      password: 'Minimal-profile-2026!',
    });
    assert.equal(result.status, 201);
    accounts.push(result.data);
  }
  const all = await request('/community/profiles', null, accounts[0].token);
  assert.ok(all.data.profiles.some((profile) => profile.id === accounts[1].user.id));
  const near = await request('/community/profiles?mode=near', null, accounts[0].token);
  assert.equal(near.data.profiles.length, 0);
  const filtered = await request('/community/profiles?gender=mujer', null, accounts[0].token);
  assert.equal(filtered.data.profiles.length, 0);
});

test('the skip payload keeps safe optional answers but never publishes sensitive answers without consent', () => {
  const draft = {
    name: ' Persona ', birthdate: '1995-01-01', gender: '', city: '',
    bio: '  Lo que me hace diferente.  ',
  };
  const community = {
    photos,
    nationalities: [''],
    languages: [{ language: '', level: 'Básico' }],
    artists: ['Artista elegido'],
    streamers: ['Referente sin consentimiento'],
    authors: ['Autor'],
    current: 'Libertario',
    faith: 'Sí',
    sensitiveConsent: false,
  };
  const before = structuredClone(community);
  assert.equal(requiredProfileError(draft, community, true, true), null);
  const data = onboardingProfile(draft, community, true, true);
  assert.equal(data.name, 'Persona');
  assert.equal(data.bio, 'Lo que me hace diferente.');
  assert.equal(data.gender, '');
  assert.equal(data.city, '');
  assert.deepEqual(data.community.languages, []);
  assert.deepEqual(data.community.artists, community.artists);
  assert.deepEqual(data.community.streamers, []);
  assert.deepEqual(data.community.authors, []);
  assert.equal(data.community.current, '');
  assert.equal(data.community.faith, '');
  assert.deepEqual(community, before);
  assert.deepEqual(
    onboardingProfile(draft, { ...community, sensitiveConsent: true }, true, true).community
      .streamers,
    community.streamers,
  );
  assert.equal(requiredProfileError({ ...draft, name: ' ' }, community, true, true).field, 'name');
  assert.equal(
    requiredProfileError({ ...draft, birthdate: '2020-01-01' }, community, true, true).field,
    'birthdate',
  );
  assert.equal(requiredProfileError(draft, { photos: [] }, true, true).field, 'photos');
  assert.equal(requiredProfileError(draft, community, false, true).field, 'consent');
  for (const bio of [undefined, null, '', ' \n', 'a'.repeat(201)])
    assert.equal(requiredProfileError({ ...draft, bio }, community, true, true).field, 'bio');
  assert.equal(requiredProfileError({ ...draft, bio: '' }, community, true, true, false), null);
});

test('the required introduction is retained for full-format clients and is not imposed on existing accounts', async (t) => {
  const { db, request } = await fixture(t);
  const body = {
    ...basic, community: undefined, gender: 'hombre', city: 'Santiago',
    email: 'full-introduction@example.test', password: 'Introduction-test-2026!',
  };
  assert.equal((await request('/auth/register', { ...body, bio: undefined })).status, 400);
  assert.equal(db.prepare('SELECT count(*) AS n FROM users WHERE seed=0').get().n, 0);
  const created = await request('/auth/register', body);
  assert.equal(created.status, 201);
  assert.equal(created.data.user.bio, basic.bio.trim());
  // A historical profile with no biography remains editable after the change.
  db.prepare("UPDATE users SET bio='' WHERE id=?").run(created.data.user.id);
  const existing = await request('/me', null, created.data.token);
  const saved = await request('/me', {
    ...existing.data, occupation: 'Nuevo trabajo',
  }, created.data.token, 'PUT');
  assert.equal(saved.status, 200);
  assert.equal(saved.data.bio, '');
});
