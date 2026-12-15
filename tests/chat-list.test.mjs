import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterChats, chatFilterCounts } from '../src/chat-list.mjs';
test('chat filters count conversations, include accepted invitations and find names without accents', () => {
  const chats = [
    {
      id: 'a',
      profile: { name: 'Tomás' },
      unread: 3,
      archived: false,
      proposals: [],
      invitations: [],
    },
    {
      id: 'b',
      profile: { name: 'Josefa' },
      unread: 0,
      archived: false,
      proposals: [{ status: 'accepted' }],
    },
    { id: 'c', profile: { name: 'María' }, unread: 1, archived: true },
    {
      id: 'd',
      profile: { name: 'Martina' },
      unread: 0,
      archived: false,
      invitations: [{ status: 'accepted' }],
    },
  ];
  const original = structuredClone(chats);
  assert.deepEqual(chatFilterCounts(chats), { all: 3, requests: 0, unread: 1, dates: 2, archived: 1 });
  assert.deepEqual(
    filterChats(chats, 'all', 'TOMAS').map((c) => c.id),
    ['a'],
  );
  assert.deepEqual(
    filterChats(chats, 'archived', 'maria').map((c) => c.id),
    ['c'],
  );
  assert.deepEqual(filterChats(chats, 'all', 'nadie'), []);
  assert.deepEqual(chats, original);
});
