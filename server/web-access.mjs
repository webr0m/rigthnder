const nativeOrigins = new Set(['https://localhost', 'capacitor://localhost']);
export function isIosAgent(agent = '', touchHint = false) {
  if (/Android|Windows|Linux/i.test(agent)) return false;
  return (
    /iPhone|iPad|iPod/i.test(agent) ||
    (/Macintosh/i.test(agent) && (/Mobile/i.test(agent) || touchHint))
  );
}
export function iosPageOnly(req, res, next) {
  const agent = req.get('User-Agent') || '';
  // iPadOS may request desktop Safari pages. The client checks touch support.
  if (isIosAgent(agent) || (/Macintosh/i.test(agent) && !/Android|Windows|Linux/i.test(agent)))
    return next();
  res
    .status(403)
    .set('Cache-Control', 'no-store')
    .type('html')
    .send(
      '<!doctype html><html lang="es"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OnlyFachos para iOS</title><body><main><h1>OnlyFachos</h1><p>Esta versión está disponible para iPhone y iPad.</p><p><a href="https://play.google.com/store/apps/details?id=com.rigthnder.app">Descargar en Google Play</a></p><a href="/">Volver a la portada</a></main></body></html>',
    );
}
export function isWebRequest(req) {
  return (
    !!(req.headers.origin || req.headers['sec-fetch-site']) &&
    !nativeOrigins.has(req.headers.origin)
  );
}
const publicPaths = new Set([
  '/health',
  '/options',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/resend-verification',
  '/auth/verify-email',
  '/auth/moderation-login',
  '/auth/registration-widget',
]);
export function appOnlyApi(req, res, next) {
  if (req.get('X-OnlyFachos-PWA') === 'ios') {
    if (isIosAgent(req.get('User-Agent'), req.get('X-OnlyFachos-iPad') === 'true')) return next();
    return res
      .status(403)
      .json({ error: 'Esta versión está disponible para iPhone y iPad.', code: 'IOS_REQUIRED' });
  }
  // Native clients do not send a browser Origin. The admin console is web-only.
  if (!isWebRequest(req)) {
    if (req.path.startsWith('/admin/'))
      return res.status(403).json({ error: 'Usa la app de OnlyFachos para acceder.', code: 'APP_REQUIRED' });
    return next();
  }
  if (publicPaths.has(req.path) || req.path.startsWith('/moderation/') || req.path.startsWith('/admin/'))
    return next();
  // Google opens in the system browser, bound to a one-use native challenge/state.
  if (
    req.method === 'GET' &&
    req.path === '/auth/google' &&
    (req.query.native === '1' ||
      (req.query.pwa === 'ios' &&
        isIosAgent(req.get('User-Agent'), /Macintosh/i.test(req.get('User-Agent') || ''))))
  )
    return next();
  if (req.method === 'GET' && req.path === '/auth/google/callback') return next();
  res.status(403).json({ error: 'Usa la app de OnlyFachos para acceder.', code: 'APP_REQUIRED' });
}
