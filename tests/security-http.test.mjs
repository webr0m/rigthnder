import { test } from 'node:test';
import assert from 'node:assert/strict';
import { securityJson } from '../server/security-http.mjs';
import { securityFlag } from '../server/security-config.mjs';

test('missing security flags retain safe defaults and invalid values never silently disable protection', () => {
  assert.equal(securityFlag(undefined, true), true);
  assert.equal(securityFlag('', true), true);
  assert.equal(securityFlag('false', true), false);
  for (const value of ['False', '0', 'yes', null]) assert.throws(() => securityFlag(value, true));
});

test('security-provider responses are bounded and redirects/errors never count as approvals', async () => {
  await assert.rejects(securityJson(async () => new Response('x'.repeat(100)), 'https://private.test', {}, 100, 20));
  await assert.rejects(securityJson(async () => new Response('{}', { status: 302 }), 'https://private.test', {}));
  await assert.rejects(securityJson(async () => Response.error(), 'https://private.test', {}));
  await assert.rejects(securityJson(async () => new Response('{broken'), 'https://private.test', {}));
});

test('timeouts cover a stalled response body as well as the initial HTTP request', async () => {
  let aborted = false;
  let stream;
  const body = new ReadableStream({
    start(controller) { stream = controller; },
  });
  await assert.rejects(securityJson(async (_url, { signal }) => {
    signal.addEventListener('abort', () => {
      aborted = true;
      stream.error(Error('aborted'));
    });
    return new Response(body);
  }, 'https://private.test', {}, 10));
  // The caller has already failed closed; no late JSON can resume its work.
  assert.equal(aborted, true);
});

test('provider availability failures are distinguished from authentication or protocol errors', async () => {
  for (const status of [408, 429, 500, 503])
    await assert.rejects(securityJson(async () => new Response('{}', { status }), 'https://private.test', {}), {
      securityFailure: 'unavailable',
    });
  for (const status of [301, 400, 401, 403])
    await assert.rejects(securityJson(async () => new Response('{}', { status }), 'https://private.test', {}), {
      securityFailure: 'invalid-response',
    });
  await assert.rejects(securityJson(async () => { throw Error('network'); }, 'https://private.test', {}), {
    securityFailure: 'unavailable',
  });
});
