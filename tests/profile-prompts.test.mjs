import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { PROFILE_PROMPTS, PROMPT_LIMITS } from '../server/profile-prompts.mjs';
import { makeCommunitySchema } from '../server/community.mjs';
import { openDatabase } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { profileCompletion, extrasProfileUpdate } from '../src/profile-completion.mjs';

test('prompt catalogue has unique codes and limits, with both categories interleaved', () => {
  assert.equal(PROFILE_PROMPTS.length, 24);
  assert.equal(new Set(PROFILE_PROMPTS.map((p) => p.code)).size, 24);
  assert.equal(PROFILE_PROMPTS.filter((p) => p.category === 'conocerte').length, 12);
  assert.deepEqual(
    PROFILE_PROMPTS.slice(0, 2).map((p) => p.code),
    ['cuando_derecha', 'domingo_ideal'],
  );
  assert.deepEqual(PROMPT_LIMITS, { count: 3, answer: 150 });
});
test('server rejects duplicate, unknown, blank, excessive or overlong prompts and requires political consent', () => {
  const schema = makeCommunitySchema(z.string()),
    base = { photos: ['one', 'two'] };
  const personal = { code: 'domingo_ideal', answer: 'Café y una caminata' };
  assert.equal(schema.safeParse({ ...base, prompts: [personal] }).success, true);
  assert.equal(
    schema.safeParse({ ...base, prompts: [{ ...personal, answer: 'a'.repeat(150) }] }).success,
    true,
  );
  for (const prompts of [
    [personal, personal],
    [{ ...personal, code: 'unknown' }],
    [{ ...personal, answer: ' ' }],
    [{ ...personal, answer: 'a'.repeat(151) }],
    PROFILE_PROMPTS.slice(1, 5).map((p) => ({ code: p.code, answer: 'Hola' })),
  ])
    assert.equal(schema.safeParse({ ...base, sensitiveConsent: true, prompts }).success, false);
  assert.equal(
    schema.safeParse({ ...base, prompts: [{ code: 'cuando_derecha', answer: 'Una conversación' }] })
      .success,
    false,
  );
  assert.equal(
    schema.safeParse({
      ...base,
      sensitiveConsent: true,
      prompts: [{ code: 'cuando_derecha', answer: 'Una conversación' }],
    }).success,
    true,
  );
});
test('new prompts count towards completion and extras updates keep legacy text', () => {
  const user = {
    name: 'Persona',
    gender: 'hombre',
    bio: 'Hola',
    city: 'Santiago',
    occupation: 'Trabajo',
    intention: 'Una relación',
    community: {
      photos: ['one', 'two', 'three'],
      authors: ['Hayek'],
      languages: [{ language: 'Español', level: 'Nativo' }],
    },
  };
  assert.equal(profileCompletion(user).next.section, 'extras');
  assert.equal(
    profileCompletion({
      ...user,
      community: { ...user.community, prompts: [{ code: 'domingo_ideal', answer: 'Café' }] },
    }).percent,
    100,
  );
  const result = extrasProfileUpdate(
    { ...user, community: { ...user.community, debate: 'Texto anterior' } },
    { languages: [], countries: [], prompts: [] },
    false,
  );
  assert.equal(result.community.debate, 'Texto anterior');
  assert.deepEqual(result.community.prompts, []);
});
test('HTTP persistence preserves prompts from older clients, supports deletion and honors consent revocation', async (t) => {
  const db = openDatabase(':memory:');
  const server = createApp(db, { demoEnabled: true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  let token;
  async function request(path, body, method = body ? 'POST' : 'GET') {
    const r = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body && JSON.stringify(body),
    });
    return { status: r.status, data: await r.json() };
  }
  const account = await request('/auth/register', {
    name: 'Preguntas QA',
    bio: 'Siempre hago preguntas.',
    email: 'prompts@example.test',
    password: 'OnlyFachos-test-2026',
    birthdate: '1995-01-01',
    gender: 'hombre',
    city: 'Santiago',
    terms: true,
    valuesConsent: true,
  });
  assert.equal(account.status, 201);
  token = account.data.token;
  const image =
    'data:image/jpeg;base64,' +
    readFileSync(new URL('../public/photos/cafe.jpg', import.meta.url)).toString('base64');
  const prompts = [
    { code: 'domingo_ideal', answer: 'Un café' },
    { code: 'cuando_derecha', answer: 'Después de una conversación' },
  ];
  const c = {
    photos: [image, image],
    debate: 'Mi texto anterior',
    sensitiveConsent: true,
    prompts,
  };
  let saved = await request('/me/community', c, 'PUT');
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.community.prompts, prompts);
  let old = { ...saved.data.community };
  delete old.prompts;
  const oldFull = extrasProfileUpdate(saved.data, { languages: [], countries: [] }, false);
  oldFull.community = old;
  saved = await request('/me', { ...oldFull, bio: 'Bio desde un cliente anterior' }, 'PUT');
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.community.prompts, prompts);
  saved = await request('/me/community', old, 'PUT');
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.community.prompts, prompts);
  const invalid = await request(
    '/me/community',
    { ...c, prompts: [prompts[0], prompts[0]] },
    'PUT',
  );
  assert.equal(invalid.status, 400);
  assert.deepEqual((await request('/me')).data.community.prompts, prompts);
  saved = await request('/me/community', { ...c, sensitiveConsent: false }, 'PUT');
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.community.prompts, [prompts[0]]);
  saved = await request('/me/community', c, 'PUT');
  const revokeFull = extrasProfileUpdate(saved.data, { languages: [], countries: [] }, false);
  revokeFull.community.sensitiveConsent = false;
  saved = await request('/me', revokeFull, 'PUT');
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.community.prompts, [prompts[0]]);
  saved = await request('/me/community', { ...c, prompts: [] }, 'PUT');
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.community.prompts, []);
  assert.equal(saved.data.community.debate, 'Mi texto anterior');
  assert.deepEqual((await request('/me/export')).data.profile.community.prompts, []);
});
