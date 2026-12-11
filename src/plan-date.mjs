export function formatPlanDate(value, locale) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value || '');
  const date = new Date(dateOnly ? value + 'T12:00:00' : value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(dateOnly ? {} : { hour: '2-digit', minute: '2-digit' }),
  });
}

export const localDateValue = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function dateEntryMode(detail) {
  return detail.proposals?.some((p) => p.status === 'accepted' || p.status === 'pending') ||
    detail.invitations?.some((p) => p.status === 'accepted')
    ? 'plan'
    : 'invite';
}
export const localTimeValue = (date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
export function localPlanDate(day, hour) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(hour)) return null;
  const date = new Date(day + 'T' + hour);
  return Number.isFinite(date.getTime()) &&
    localDateValue(date) === day &&
    localTimeValue(date) === hour
    ? date
    : null;
}
export function plannerDays(now = new Date(), count = 7) {
  const day = new Date(now);
  day.setHours(12, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(day);
    date.setDate(day.getDate() + i);
    return date;
  });
}
export function initialPlanFields(detail, initialPlan, now = new Date()) {
  const source = initialPlan || detail.proposals?.find((p) => p.status === 'accepted');
  const date = source?.day ? new Date(source.day) : null;
  if (date && Number.isFinite(date.getTime()))
    return { day: localDateValue(date), hour: localTimeValue(date), place: source.place || '' };
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  return { day: localDateValue(tomorrow), hour: '11:00', place: '' };
}
export function dateCalendarEvent(plan, now = Date.now(), title = 'Cita · OnlyFachos') {
  const stamp = (value) => new Date(value).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const escape = (value) =>
    value
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/[,;]/g, '\\$&');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OnlyFachos//Beta1//ES',
    'BEGIN:VEVENT',
    'UID:' + plan.id + '@onlyfachos',
    'DTSTAMP:' + stamp(now),
    'DTSTART:' + stamp(plan.day),
    'DTEND:' + stamp(Date.parse(plan.day) + 3600000),
    'SUMMARY:' + escape(title),
    'LOCATION:' + escape(plan.place),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
