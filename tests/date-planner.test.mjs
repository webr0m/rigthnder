import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateEntryMode,
  localPlanDate,
  localDateValue,
  localTimeValue,
  plannerDays,
  initialPlanFields,
  dateCalendarEvent,
} from '../src/plan-date.mjs';
process.env.TZ = 'America/Santiago';
test('date entry follows current mutual and pending states instead of opening another invitation', () => {
  assert.equal(dateEntryMode({}), 'invite');
  assert.equal(dateEntryMode({ invitations: [{ status: 'pending' }] }), 'invite');
  assert.equal(dateEntryMode({ invitations: [{ status: 'accepted' }] }), 'plan');
  assert.equal(dateEntryMode({ proposals: [{ status: 'pending' }] }), 'plan');
  assert.equal(dateEntryMode({ proposals: [{ status: 'accepted' }] }), 'plan');
});
test('planner validates local civil dates and time without silently rolling them over', () => {
  const valid = localPlanDate('2026-12-03', '11:15');
  assert.ok(valid);
  assert.equal(localDateValue(valid), '2026-12-03');
  assert.equal(localTimeValue(valid), '11:15');
  for (const [day, hour] of [
    ['2026-02-29', '11:00'],
    ['2026-12-32', '11:00'],
    ['2026-12-03', '24:00'],
    ['2026-12-03', '12:70'],
    ['', '11:00'],
    ['2026-12-03', ''],
  ])
    assert.equal(localPlanDate(day, hour), null);
});
test('planner enumerates calendar days across months and preserves an agreed plan when editing', () => {
  assert.deepEqual(plannerDays(new Date('2026-12-29T12:00:00')).map(localDateValue), [
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
    '2027-01-04',
  ]);
  const accepted = { status: 'accepted', day: '2026-12-03T14:00:00Z', place: 'Café acordado' };
  assert.deepEqual(initialPlanFields({ proposals: [accepted] }, null), {
    day: '2026-12-03',
    hour: '11:00',
    place: 'Café acordado',
  });
  assert.deepEqual(
    initialPlanFields(
      { proposals: [accepted] },
      { day: '2026-12-04T15:30:00Z', place: 'Alternativa' },
    ),
    { day: '2026-12-04', hour: '12:30', place: 'Alternativa' },
  );
  assert.deepEqual(initialPlanFields({}, null, new Date('2026-12-31T23:00:00')), {
    day: '2027-01-01',
    hour: '11:00',
    place: '',
  });
});
test('calendar export keeps the exact agreed instant and escapes user text as one location', () => {
  const result = dateCalendarEvent(
    { id: 'plan-qa', day: '2026-12-03T14:00:00Z', place: 'Café, Santiago; centro\r\nBEGIN:VEVENT' },
    Date.parse('2026-12-02T15:00:00Z'),
  );
  assert.ok(result.includes('DTSTART:20261203T140000Z\r\n'));
  assert.ok(result.includes('DTEND:20261203T150000Z\r\n'));
  assert.ok(result.includes('LOCATION:Café\\, Santiago\\; centro\\nBEGIN:VEVENT\r\n'));
  assert.equal(result.split('\r\n').filter((line) => line === 'BEGIN:VEVENT').length, 1);
  assert.ok(result.endsWith('END:VCALENDAR\r\n'));
});
