import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPresence } from '../src/app-presence.mjs';

test('foreground heartbeats pause for hidden/inactive clients and resume without private data', async () => {
  const calls = [];
  let tick,
    cancelled = false;
  const controller = startPresence({
    send: async (body) => {
      calls.push(body);
    },
    platform: 'android',
    active: false,
    schedule: (fn) => {
      tick = fn;
      return 1;
    },
    cancel: () => {
      cancelled = true;
    },
  });
  const flush = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  await flush();
  assert.equal(calls.at(-1).visible, false);
  controller.setActive(true);
  await flush();
  assert.equal(calls.at(-1).visible, true);
  controller.setScreen('chat');
  await flush();
  assert.deepEqual(calls.at(-1), { visible: true, platform: 'android', screen: 'chat' });
  controller.setVisible(false);
  await flush();
  const count = calls.length;
  tick();
  await flush();
  assert.equal(calls.length, count);
  controller.setVisible(true);
  await flush();
  assert.equal(calls.at(-1).visible, true);
  controller.stop();
  tick();
  await flush();
  assert.equal(cancelled, true);
  assert.equal(calls.length, count + 1);
});
