export const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export function referralCodeFrom(value = '') {
  const text = value.trim();
  if (!text) return '';
  if (REFERRAL_CODE_PATTERN.test(text)) return text;
  try {
    const url = new URL(text);
    const code = url.pathname.match(/^\/r\/([A-Za-z0-9_-]{22})\/?$/)?.[1];
    if (url.origin === 'https://onlyfachos.webrom.cc' && code) return code;
  } catch {}
  throw Error('Introduce un código o enlace de invitación válido.');
}
