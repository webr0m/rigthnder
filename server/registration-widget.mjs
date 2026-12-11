import { randomBytes } from 'node:crypto';

export function registrationWidget(req, res, protection, origins) {
  const parent = req.query.parent;
  if (typeof parent !== 'string' || !origins.has(parent)) return res.status(403).end();
  const { siteKey, ticket } = protection.widget(req);
  const nonce = randomBytes(18).toString('base64');
  const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
  res.removeHeader('X-Frame-Options');
  res
    .set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}' https://challenges.cloudflare.com; style-src 'nonce-${nonce}'; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; frame-ancestors ${[...origins].join(' ')}; base-uri 'none'; form-action 'none'`,
    })
    .type('html')
    .send(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
  <style nonce="${nonce}">html,body{margin:0;background:transparent}#captcha{min-height:65px}</style></head><body>
  <div id="captcha"></div><script nonce="${nonce}">
  const notify=token=>parent.postMessage({type:'onlyfachos-turnstile',ticket:${json(ticket)},token},${json(parent)});
  window.onTurnstileLoad=()=>turnstile.render('#captcha',{sitekey:${json(siteKey)},action:'register',cData:${json(ticket)},
    size:'flexible',theme:'auto',callback:notify,'expired-callback':()=>notify(null),
    'error-callback':()=>notify(null),'refresh-expired':'auto'});
  </script><script nonce="${nonce}" src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&amp;render=explicit" async defer></script>
  </body></html>`);
}
