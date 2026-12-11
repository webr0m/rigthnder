export const REFERENCE_RULES = Object.freeze({
  messages: 101,
  days: 3,
  each: 30,
  qualities: 3,
  text: 140,
});
export const REFERENCE_QUALITIES = [
  { code: 'buena_conversa', label: 'Buena conversa' },
  { code: 'respetuoso', label: 'Respetuoso', female: 'Respetuosa' },
  { code: 'atento', label: 'Atento', female: 'Atenta' },
  { code: 'divertido', label: 'Divertido', female: 'Divertida' },
  { code: 'sabe_lo_que_habla', label: 'Sabe de lo que habla' },
  { code: 'quien_dice_ser', label: 'Es quien dice ser' },
];
export function referenceQuality(code, gender) {
  const item = REFERENCE_QUALITIES.find((q) => q.code === code);
  return item ? (gender === 'mujer' && item.female) || item.label : '';
}
const chileDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dateNotice =
  /^(?:\[Respuesta simulada · DEMO\] )?(?:☕ Propuesta de cita: |☕ Acepto esta propuesta de cita\. Día y lugar confirmados: |Esta propuesta no me acomoda: |Retiré mi propuesta de cita: )/;
function containsWords(text) {
  return /[\p{L}\p{N}]/u.test(
    text
      .replace(/[0-9#*]\uFE0F?\u20E3/gu, '')
      .replace(
        /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F\uFE0E]/gu,
        '',
      ),
  );
}
export function referenceProgress(messages, userA, userB, rules = REFERENCE_RULES) {
  const valid = messages.filter(
    (m) =>
      [userA, userB].includes(m.sender_id) &&
      (m.kind === 'audio' ||
        m.kind === 'image' ||
        ((!m.kind || m.kind === 'text') && !dateNotice.test(m.text) && containsWords(m.text))),
  );
  const days = new Set(valid.map((m) => chileDay.format(m.created_at))).size;
  const a = valid.filter((m) => m.sender_id === userA).length;
  const b = valid.length - a;
  const missing = {
    messages: Math.max(0, rules.messages - valid.length),
    days: Math.max(0, rules.days - days),
    each: Math.max(0, rules.each - Math.min(a, b)),
  };
  return {
    messages: valid.length,
    days,
    missing,
    eligible: !Object.values(missing).some(Boolean),
    rules,
  };
}
