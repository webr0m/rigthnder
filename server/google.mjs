import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scryptAsync = promisify(scrypt);
import { z } from 'zod';
import { assertAccountAccess, refreshSuspensions } from './account-access.mjs';
import { clearAffiliateInvitation, recordAffiliateRegistration } from './affiliates.mjs';
import { recordRegistrationMetadata } from './registration-metadata.mjs';
import {
  optionalGender,
  optionalCity,
  requireMinimalPhotos,
  registrationBio,
} from './profile-basics.mjs';
const hash = (v) => createHash('sha256').update(v).digest('hex');
const cookieValue = (req, name) =>
  req.headers.cookie
    ?.split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith(name + '='))
    ?.split('=')[1];

export function mountGoogleAuth(
  app,
  db,
  {
    auth,
    production,
    parse,
    session,
    validBirthdate,
    google,
    communitySchema,
    registration,
    photos,
    photoReview,
    registrationMetadata,
    fetch: fetchImpl = fetch,
  },
) {
  const config = google || {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI,
    publicUrl: process.env.PUBLIC_URL || 'http://localhost:3000',
  };
  const enabled = !!(config.clientId && config.clientSecret && config.redirectUri);
  const cookieOptions = {
    httpOnly: true,
    secure: production,
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60_000,
  };
  const registrationLifetime = 60 * 60_000;
  const pendingCookieOptions = { ...cookieOptions, maxAge: registrationLifetime };
  const pendingTicket = (req) => req.body?.ticket || cookieValue(req, 'rigthnder_google_pending');
  const nativeHandoff = (res, saved, payload) => {
    const code = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO oauth_handoffs VALUES (?,?,?,?)').run(
      hash(code),
      JSON.stringify(payload),
      saved.challenge,
      Date.now() + 2 * 60_000,
    );
    return res.redirect('com.rigthnder.app://auth?code=' + code);
  };
  app.post('/api/auth/google/link', auth, async (req, res) => {
    if (!enabled || req.user.demo)
      return res.status(400).json({ error: 'Google no está disponible para esta cuenta.' });
    const p = parse(
      z.object({
        password: z.string().min(1).max(128),
        native: z.boolean().default(false),
        challenge: z
          .string()
          .regex(/^[A-Za-z0-9_-]{43}$/)
          .optional(),
      }),
      req.body,
    );
    if (p.native && !p.challenge)
      return res.status(400).json({ error: 'Falta el comprobante de acceso móvil.' });
    if (req.user.google_sub)
      return res.status(409).json({ error: 'Google ya está vinculado a tu cuenta.' });
    const storedPassword = req.user.password;
    const [salt, digest] = (storedPassword || 'invalid:00').split(':');
    const calculated = await scryptAsync(p.password, salt, 64),
      expected = Buffer.from(digest || '', 'hex');
    const latest = db.prepare('SELECT password FROM users WHERE id=?').get(req.user.id);
    if (
      expected.length !== calculated.length ||
      !timingSafeEqual(expected, calculated) ||
      latest?.password !== storedPassword
    )
      return res.status(401).json({ error: 'La contraseña no es correcta.' });
    db.prepare('DELETE FROM oauth_link_tickets WHERE expires_at<?').run(Date.now());
    const ticket = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO oauth_link_tickets VALUES (?,?,?,?,?,?)').run(
      hash(ticket),
      req.user.id,
      req.sessionHash,
      p.native ? 1 : 0,
      p.challenge || '',
      Date.now() + 2 * 60_000,
    );
    res.json({ url: config.publicUrl + '/api/auth/google?linkTicket=' + ticket });
  });
  app.get('/api/auth/google', (req, res) => {
    if (!enabled)
      return res.status(503).json({
        error:
          'Configura GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y GOOGLE_REDIRECT_URI en el servidor para activar Google.',
      });
    let link;
    if (req.query.linkTicket !== undefined) {
      if (typeof req.query.linkTicket !== 'string' || !/^[a-f0-9]{64}$/.test(req.query.linkTicket))
        return res
          .status(400)
          .json({ error: 'La vinculación expiró. Inténtalo de nuevo desde Ajustes.' });
      link = db
        .prepare('SELECT * FROM oauth_link_tickets WHERE ticket_hash=? AND expires_at>?')
        .get(hash(req.query.linkTicket), Date.now());
      if (!link)
        return res
          .status(400)
          .json({ error: 'La vinculación expiró. Inténtalo de nuevo desde Ajustes.' });
      db.prepare('DELETE FROM oauth_link_tickets WHERE ticket_hash=?').run(
        hash(req.query.linkTicket),
      );
    }
    const native = link ? !!link.native : req.query.native === '1';
    if (req.query.rememberMe !== undefined && !['0', '1'].includes(req.query.rememberMe))
      return res.status(400).json({ error: 'La opción de recordar sesión no es válida.' });
    const rememberMe = req.query.rememberMe !== '0';
    const challenge = native ? link?.challenge || req.query.challenge : '';
    if (native && !/^[A-Za-z0-9_-]{43}$/.test(challenge || ''))
      return res.status(400).json({ error: 'Falta el comprobante de acceso móvil.' });
    for (const table of ['oauth_states', 'oauth_pending', 'oauth_handoffs'])
      db.prepare(`DELETE FROM ${table} WHERE expires_at < ?`).run(Date.now());
    const state = randomBytes(32).toString('hex');
    db.prepare(
      'INSERT INTO oauth_states (state_hash,native,challenge,expires_at,remember_me,link_user_id,link_session_hash) VALUES (?,?,?,?,?,?,?)',
    ).run(
      hash(state),
      native ? 1 : 0,
      challenge,
      Date.now() + 15 * 60_000,
      rememberMe ? 1 : 0,
      link?.user_id || null,
      link?.session_hash || null,
    );
    res.cookie('rigthnder_oauth_state', state, cookieOptions);
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    }).toString();
    res.redirect(url.toString());
  });
  app.get('/api/auth/google/callback', async (req, res) => {
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const saved =
      state &&
      db
        .prepare('SELECT * FROM oauth_states WHERE state_hash=? AND expires_at>?')
        .get(hash(state), Date.now());
    if (!saved || cookieValue(req, 'rigthnder_oauth_state') !== state)
      return res.status(400).json({
        error:
          'La solicitud de Google expiró o no coincide con este navegador. Vuelve a iniciar sesión.',
      });
    db.prepare('DELETE FROM oauth_states WHERE state_hash=?').run(hash(state));
    res.clearCookie('rigthnder_oauth_state', cookieOptions);
    const fail = (message) =>
      res.redirect(
        saved.native
          ? 'com.rigthnder.app://auth?error=' + encodeURIComponent(message)
          : config.publicUrl + '/ios/?oauth_error=' + encodeURIComponent(message),
      );
    if (!enabled || req.query.error || typeof req.query.code !== 'string')
      return fail('Se canceló el acceso con Google.');
    try {
      const tokenResponse = await fetchImpl('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: req.query.code,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          redirect_uri: config.redirectUri,
          grant_type: 'authorization_code',
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!tokenResponse.ok) throw new Error('exchange');
      const tokens = await tokenResponse.json();
      if (!tokens.access_token) throw new Error('token');
      const infoResponse = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + tokens.access_token },
        signal: AbortSignal.timeout(15_000),
      });
      if (!infoResponse.ok) throw new Error('userinfo');
      const info = await infoResponse.json();
      if (
        typeof info.sub !== 'string' ||
        !info.sub ||
        typeof info.email !== 'string' ||
        !info.email ||
        info.email_verified !== true
      )
        throw new Error('unverified');
      if (saved.link_user_id) {
        const user = db
          .prepare('SELECT * FROM users WHERE id=? AND demo=0')
          .get(saved.link_user_id);
        const active = db
          .prepare('SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>?')
          .get(saved.link_session_hash, saved.link_user_id, Date.now());
        if (!user || !active)
          return fail('La vinculación expiró. Inténtalo de nuevo desde Ajustes.');
        if (user.email.toLowerCase() !== info.email.toLowerCase())
          return fail('Elige la cuenta de Google con el mismo correo que tu cuenta OnlyFachos.');
        if (user.google_sub && user.google_sub !== info.sub)
          return fail('Tu cuenta ya tiene otra identidad de Google vinculada.');
        const other = db
          .prepare('SELECT id FROM users WHERE google_sub=? AND id<>?')
          .get(info.sub, user.id);
        if (other) return fail('Esa cuenta de Google ya está vinculada a otro perfil.');
        db.prepare(
          'UPDATE users SET google_sub=?,email_verified_at=COALESCE(email_verified_at,?) WHERE id=?',
        ).run(info.sub, Date.now(), user.id);
        return saved.native
          ? nativeHandoff(res, saved, { linked: true })
          : res.redirect(config.publicUrl + '/ios/?google=linked');
      }
      refreshSuspensions(db);
      const existing = db
        .prepare('SELECT * FROM users WHERE google_sub=? AND demo=0')
        .get(info.sub);
      if (
        !existing &&
        db.prepare('SELECT 1 FROM users WHERE email=?').get(info.email.toLowerCase())
      )
        return fail(
          'Este correo ya usa contraseña. Entra con ella y vincula Google desde Perfil → Ajustes.',
        );
      let payload;
      if (existing) {
        assertAccountAccess({ ...existing, email_verified_at: Date.now() });
        db.prepare(
          'UPDATE users SET email_verified_at=COALESCE(email_verified_at,?) WHERE id=?',
        ).run(Date.now(), existing.id);
        payload = { userId: existing.id, rememberMe: !!saved.remember_me };
      } else {
        const ticket = randomBytes(32).toString('hex');
        const identity = {
          sub: info.sub,
          email: info.email.toLowerCase(),
          name: (info.given_name || info.name || '').slice(0, 40),
          rememberMe: !!saved.remember_me,
        };
        db.prepare('INSERT INTO oauth_pending VALUES (?,?,?)').run(
          hash(ticket),
          JSON.stringify(identity),
          Date.now() + registrationLifetime,
        );
        payload = {
          ticket,
          expiresAt: Date.now() + registrationLifetime,
          identity: { name: identity.name, email: identity.email },
          rememberMe: identity.rememberMe,
        };
      }
      if (saved.native) {
        return nativeHandoff(res, saved, payload);
      }
      if (existing) session(res, existing, !!saved.remember_me);
      else res.cookie('rigthnder_google_pending', payload.ticket, pendingCookieOptions);
      res.redirect(config.publicUrl + (existing ? '/ios/?google=ok' : '/ios/?google=complete'));
    } catch (error) {
      fail(
        error.code === 'ACCOUNT_RESTRICTED'
          ? error.message
          : 'No pudimos verificar tu cuenta de Google. Inténtalo de nuevo.',
      );
    }
  });
  app.post('/api/auth/google/exchange', (req, res) => {
    const { code, verifier } = parse(
      z.object({ code: z.string().length(64), verifier: z.string().min(43).max(128) }),
      req.body,
    );
    const row = db
      .prepare('SELECT * FROM oauth_handoffs WHERE code_hash=? AND expires_at>?')
      .get(hash(code), Date.now());
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    if (!row || row.challenge !== challenge)
      return res.status(401).json({ error: 'El enlace de acceso no es válido o expiró.' });
    db.prepare('DELETE FROM oauth_handoffs WHERE code_hash=?').run(hash(code));
    const payload = JSON.parse(row.payload);
    if (payload.userId) {
      const user = db.prepare('SELECT * FROM users WHERE id=?').get(payload.userId);
      if (!user) return res.status(401).json({ error: 'La cuenta ya no está disponible.' });
      return res.json(session(res, user, payload.rememberMe ?? true));
    }
    res.json(payload);
  });
  const pending = (req, res) => {
    const ticket =
      req.method === 'POST' ? pendingTicket(req) : cookieValue(req, 'rigthnder_google_pending');
    const row =
      ticket &&
      db
        .prepare('SELECT * FROM oauth_pending WHERE ticket_hash=? AND expires_at>?')
        .get(hash(ticket), Date.now());
    if (!row)
      return res
        .status(404)
        .json({ code: 'GOOGLE_REGISTRATION_EXPIRED', error: 'El registro con Google expiró.' });
    const identity = JSON.parse(row.payload);
    res.json({
      expiresAt: row.expires_at,
      rememberMe: identity.rememberMe,
      identity: { name: identity.name, email: identity.email },
    });
  };
  app.get('/api/auth/google/pending', pending);
  app.post('/api/auth/google/pending', pending);
  app.delete('/api/auth/google/pending', (req, res) => {
    const ticket = pendingTicket(req);
    if (typeof ticket === 'string' && /^[a-f0-9]{64}$/.test(ticket))
      db.prepare('DELETE FROM oauth_pending WHERE ticket_hash=?').run(hash(ticket));
    res.clearCookie('rigthnder_google_pending', pendingCookieOptions);
    res.json({ ok: true });
  });
  app.post('/api/auth/google/complete', async (req, res) => {
    const ticket = pendingTicket(req);
    const row =
      typeof ticket === 'string' &&
      db
        .prepare('SELECT * FROM oauth_pending WHERE ticket_hash=? AND expires_at>?')
        .get(hash(ticket), Date.now());
    if (!row)
      return res.status(401).json({
        code: 'GOOGLE_REGISTRATION_EXPIRED',
        error:
          'Tu validación de Google venció. Tus datos del formulario se conservan; vuelve a validar Google para continuar.',
      });
    const p = parse(
      z
        .object({
          name: z.string().trim().min(2).max(40),
          birthdate: validBirthdate,
          appearance: z.enum(['light', 'dark', 'auto']).default('auto'),
          language: z.enum(['es', 'en', 'de']).default('es'),
          gender: optionalGender,
          city: optionalCity,
          terms: z.literal(true),
          valuesConsent: z.literal(true),
          community: communitySchema.optional(),
          bio: registrationBio,
          occupation: z.string().trim().max(80).default(''),
          lookingFor: z.enum(['mujer', 'hombre', 'otro', 'todos']).default('todos'),
          referralCode: z
            .string()
            .regex(/^[A-Za-z0-9_-]{22}$/)
            .optional(),
        })
        .superRefine(requireMinimalPhotos),
      req.body,
    );
    const identity = JSON.parse(row.payload),
      id = randomUUID(),
      now = new Date().toISOString();
    await registration.verify(req, identity.email);
    const photoResult = await photos.checkRegistration(p.community?.photos || [], { actor: 'registration:' + req.ip });
    db.exec('BEGIN IMMEDIATE');
    try {
      // A cancellation/other process may have consumed this ticket during moderation.
      if (!db.prepare('SELECT 1 FROM oauth_pending WHERE ticket_hash=? AND expires_at>?').get(hash(ticket), Date.now()))
        throw Object.assign(Error('El registro con Google expiró.'), { status: 401, code: 'GOOGLE_REGISTRATION_EXPIRED' });
      db.prepare(
        `INSERT INTO users (id,email,google_sub,email_verified_at,name,birthdate,gender,city,
          values_json,interests_json,consent_at,created_at,community_json,photo,bio,occupation,
          looking_for,settings_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id,
        identity.email,
        identity.sub,
        Date.now(),
        p.name,
        p.birthdate,
        p.gender,
        p.city,
        JSON.stringify(p.community ? [] : ['Libertad']),
        JSON.stringify(['Café']),
        now,
        now,
        JSON.stringify(p.community || {}),
        p.community?.photos[0] ?? '',
        p.bio,
        p.community ? p.occupation : '',
        p.community ? p.lookingFor : 'todos',
        JSON.stringify({ appearance: p.appearance, language: p.language }),
      );
      registration.recordAccount(req, identity.email);
      recordAffiliateRegistration(db, req, id);
      photoReview.enqueueRegistration(id, p.community?.photos || [], photoResult);
      recordRegistrationMetadata(db, req, id, 'google', registrationMetadata);
      db.prepare('DELETE FROM oauth_pending WHERE ticket_hash=?').run(hash(ticket));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      if (error.message.includes('UNIQUE'))
        return res
          .status(409)
          .json({ error: 'Ese correo ya tiene una cuenta. Vuelve a iniciar sesión.' });
      throw error;
    }
    clearAffiliateInvitation(req, res, production);
    res.clearCookie('rigthnder_google_pending', pendingCookieOptions);
    res
      .status(201)
      .json(
        session(
          res,
          db.prepare('SELECT * FROM users WHERE id=?').get(id),
          identity.rememberMe ?? true,
        ),
      );
  });
  return enabled;
}
