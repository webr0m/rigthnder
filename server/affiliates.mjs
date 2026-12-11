import { randomBytes } from 'node:crypto';
import { refreshSuspensions } from './account-access.mjs';

const cookieName = 'rigthnder_referral';
const codePattern = /^[A-Za-z0-9_-]{22}$/;
const invitationCookie = (req) =>
  req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
const cookieOptions = (production) => ({
  httpOnly: true,
  secure: production,
  sameSite: 'lax',
  path: '/',
});
const activeAffiliate = `
  SELECT a.user_id FROM affiliates a JOIN users u ON u.id=a.user_id
  WHERE a.code=? AND u.moderation_status='active' AND u.demo=0 AND u.seed=0
`;

export function recordAffiliateRegistration(db, req, userId) {
  const code = req.body?.referralCode || invitationCookie(req);
  if (!codePattern.test(code || '')) return;
  db.prepare(
    `INSERT INTO affiliate_registrations (user_id, affiliate_id, created_at)
     SELECT ?, a.user_id, ? FROM (${activeAffiliate}) a WHERE a.user_id<>?`,
  ).run(userId, Date.now(), code, userId);
}

export function clearAffiliateInvitation(req, res, production) {
  if (invitationCookie(req)) res.clearCookie(cookieName, cookieOptions(production));
}

export function mountAffiliates(app, db, { auth, production }) {
  // A link preview using HEAD must not set attribution.
  app.head('/r/:code', (_req, res) => {
    res.set('Cache-Control', 'no-store').redirect(302, '/#afiliados');
  });
  app.get('/r/:code', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const code = req.params.code;
    if (codePattern.test(code)) {
      refreshSuspensions(db);
      const lookup = db.prepare(activeAffiliate);
      if (lookup.get(code)) {
        const previous = invitationCookie(req);
        if (!codePattern.test(previous || '') || !lookup.get(previous))
          res.cookie(cookieName, code, {
            ...cookieOptions(production),
            maxAge: 30 * 24 * 60 * 60_000,
          });
      }
    }
    res.redirect(302, codePattern.test(code) ? '/?ref=' + code + '#afiliados' : '/#afiliados');
  });

  function realAccount(req, res, next) {
    if (req.user.demo) return res.status(403).json({ error: 'Disponible para cuentas reales.' });
    next();
  }
  function dashboard(req, res) {
    const data = db
      .prepare(
        `SELECT a.code, COUNT(r.user_id) AS registrations,
              COUNT(u.email_verified_at) AS confirmed
       FROM affiliates a
       LEFT JOIN affiliate_registrations r ON r.affiliate_id=a.user_id
       LEFT JOIN users u ON u.id=r.user_id
       WHERE a.user_id=?
       GROUP BY a.user_id`,
      )
      .get(req.user.id);
    res.json(data || { code: null, registrations: 0, confirmed: 0 });
  }
  app.get('/api/me/affiliate', auth, realAccount, dashboard);
  app.post('/api/me/affiliate', auth, realAccount, (req, res) => {
    db.prepare(
      'INSERT INTO affiliates (user_id, code) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING',
    ).run(req.user.id, randomBytes(16).toString('base64url'));
    dashboard(req, res);
  });
}
