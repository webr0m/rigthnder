export function captchaMessage(event, frameWindow, challenge) {
  if (
    !frameWindow ||
    !challenge ||
    event.source !== frameWindow ||
    event.origin !== new URL(challenge.widgetUrl).origin ||
    event.data?.type !== 'onlyfachos-turnstile' ||
    event.data.ticket !== challenge.ticket
  )
    return undefined;
  const token = event.data.token;
  if (token === null) return null;
  if (typeof token !== 'string' || !token || token.length > 2048) return undefined;
  return { ticket: challenge.ticket, token };
}
