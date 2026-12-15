import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { createAdminMfa } from './admin-mfa.mjs';
import { adminPermissions, adminRole } from './admin-permissions.mjs';

const derive = promisify(scrypt);
export const adminHash = (value) => createHash('sha256').update(value).digest('hex');
const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,64}$/);
const passwordSchema = z.string().min(16).max(128);
const absoluteLifetime = 8 * 60 * 60_000;
const idleLifetime = 30 * 60_000;
const cookieName = 'onlyfachos_admin';
const safeEqual = (a, b) => {
  const left = Buffer.from(a || '');
  const right = Buffer.from(b || '');
  return left.length === right.length && timingSafeEqual(left, right);
};

export async function adminPasswordHash(password) {
  passwordSchema.parse(password);
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derive(password, salt, 64)).toString('hex');
}

async function verifyPassword(password, stored) {
  const [salt, expected] = (stored || 'unconfigured:').split(':');
  const actual = (await derive(password, salt, 64)).toString('hex');
  return safeEqual(actual, expected);
}

export function adminAudit(db, adminId, action, targetId = null, reason = '') {
  db.prepare(
    `INSERT INTO admin_audit(id,admin_id,action,target_user_id,created_at,reason)
    VALUES(?,?,?,?,?,?)`,
  ).run(randomUUID(), adminId, action, targetId, Date.now(), reason);
}

export async function confirmAdminPassword(db, req, password) {
  reserveAdminProof(db, req.admin.admin_id);
  const account = db.prepare('SELECT * FROM admin_accounts WHERE id=?').get(req.admin.admin_id);
  const valid = await verifyPassword(password, account?.password_hash);
  if (!valid)
    throw Object.assign(Error('Confirma tu contraseña administrativa o vuelve a iniciar sesión.'), {
      status: 403,
    });
  assertAdminSessionCurrent(db, req, account.password_hash);
  return account;
}

export function assertAdminSessionCurrent(db, req, passwordHash) {
  const active = db
    .prepare(
      `SELECT 1 FROM admin_sessions s
    JOIN admin_accounts a ON a.id=s.admin_id
    LEFT JOIN admin_mfa f ON f.admin_id=a.id
    WHERE s.token_hash=? AND s.expires_at>? AND s.last_used_at>? AND a.disabled=0
    AND a.password_hash=? AND coalesce((SELECT p.role FROM admin_permissions p WHERE p.admin_id=a.id),'analyst')=?
    AND (f.admin_id IS NULL OR EXISTS
      (SELECT 1 FROM admin_session_factors v WHERE v.token_hash=s.token_hash AND v.factor_version=f.version))`,
    )
    .get(req.admin.token_hash, Date.now(), Date.now() - idleLifetime, passwordHash, req.admin.role);
  if (!active)
    throw Object.assign(Error('Tu sesión cambió. Inicia sesión de nuevo.'), { status: 401 });
}
function proofKey(id) {
  return adminHash('security-proof:' + id);
}
function reserveAdminProof(db, id) {
  const now = Date.now();
  const key = proofKey(id);
  db.prepare('DELETE FROM admin_login_attempts WHERE expires_at<=?').run(now);
  const reserved = db
    .prepare(
      `INSERT INTO admin_login_attempts VALUES(?,1,?)
    ON CONFLICT(key_hash) DO UPDATE SET count=count+1 WHERE count<5`,
    )
    .run(key, now + 15 * 60_000);
  if (!reserved.changes)
    throw Object.assign(Error('Demasiados intentos de confirmación. Espera 15 minutos.'), {
      status: 429,
      retryAfter: 900,
    });
}
export function clearAdminProof(db, id) {
  db.prepare('DELETE FROM admin_login_attempts WHERE key_hash=?').run(proofKey(id));
}
// Caller owns the transaction so an unsuccessful operation cannot spend a
// recovery code or partially change the replay counter.
export function confirmAdminFactor(db, req, code = '') {
  const method = req.adminMfa.consume(req.admin.admin_id, code);
  if (method === 'recovery') adminAudit(db, req.admin.admin_id, 'mfa_recovery_used');
  return method;
}

// No account is created automatically, and ordinary app/moderator sessions never grant access.
export function mountAdminAuth(app, db, { production, origins, parse, security }) {
  const mfa = createAdminMfa(db, security);
  const codeSchema = z.string().trim().max(64).default('');
  const cookieOptions = {
    httpOnly: true,
    secure: production,
    sameSite: 'strict',
    path: '/api/admin',
  };
  const trustedOrigin = (origin) =>
    origins.has(origin) &&
    !['https://localhost', 'capacitor://localhost'].includes(origin) &&
    (!production || origin.startsWith('https://'));
  function describe(admin, token, expiresAt) {
    const role = adminRole(db, admin.id);
    return {
      username: admin.username,
      role,
      permissions: adminPermissions(role),
      mfaEnabled: !!mfa.active(admin.id),
      csrf: adminHash(token + ':csrf'),
      expiresAt,
    };
  }
  // Called only after password + factor verification (or confirmed enrollment).
  // Caller owns the transaction; requireAdmin never upgrades existing sessions.
  function issue(admin) {
    const token = randomBytes(32).toString('hex');
    const hash = adminHash(token);
    const now = Date.now();
    const expiresAt = now + absoluteLifetime;
    db.prepare('INSERT INTO admin_sessions VALUES(?,?,?,?,?)').run(
      hash,
      admin.id,
      now,
      now,
      expiresAt,
    );
    const factor = mfa.active(admin.id);
    if (factor)
      db.prepare('INSERT INTO admin_session_factors VALUES(?,?)').run(hash, factor.version);
    return { token, session: describe(admin, token, expiresAt) };
  }
  function sendSession(res, issued, extra = {}) {
    res.cookie(cookieName, issued.token, { ...cookieOptions, maxAge: absoluteLifetime });
    res.json({ ...extra, session: issued.session });
  }
  app.use('/api/admin', (req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Cloudflare-CDN-Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    });
    if (
      req.headers['sec-fetch-site'] === 'cross-site' ||
      (req.headers.origin && !trustedOrigin(req.headers.origin)) ||
      (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !trustedOrigin(req.headers.origin))
    )
      return res.status(403).json({ error: 'Origen administrativo no permitido.' });
    next();
  });
  app.post(
    '/api/admin/login',
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 10,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Demasiados intentos. Espera 15 minutos.' },
    }),
    async (req, res) => {
      const input = parse(
        z
          .object({
            username: usernameSchema,
            password: z.string().max(128),
            code: codeSchema,
          })
          .strict(),
        req.body,
      );
      const now = Date.now();
      const key = adminHash(input.username);
      db.prepare('DELETE FROM admin_login_attempts WHERE expires_at<=?').run(now);
      const reserved = db
        .prepare(
          `INSERT INTO admin_login_attempts VALUES(?,1,?)
        ON CONFLICT(key_hash) DO UPDATE SET count=count+1 WHERE count<5`,
        )
        .run(key, now + 15 * 60_000);
      if (!reserved.changes) {
        res.set('Retry-After', '900');
        return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
      }
      const admin = db
        .prepare('SELECT * FROM admin_accounts WHERE username=? AND disabled=0')
        .get(input.username);
      const valid = await verifyPassword(input.password, admin?.password_hash);
      const latest = admin && db.prepare('SELECT * FROM admin_accounts WHERE id=?').get(admin.id);
      if (
        !admin ||
        !valid ||
        !latest ||
        latest.disabled ||
        latest.password_hash !== admin.password_hash
      )
        return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      let issued;
      db.exec('BEGIN IMMEDIATE');
      try {
        if (
          !db
            .prepare('SELECT 1 FROM admin_accounts WHERE id=? AND password_hash=? AND disabled=0')
            .get(admin.id, admin.password_hash)
        )
          throw Object.assign(Error('Usuario o contraseña incorrectos.'), { status: 401 });
        const factor = mfa.active(admin.id);
        if (factor && !input.code)
          throw Object.assign(
            Error('Introduce el código de tu autenticador o uno de recuperación.'),
            { status: 401, code: 'ADMIN_MFA_REQUIRED' },
          );
        if (factor) {
          try {
            const method = mfa.consume(admin.id, input.code);
            if (method === 'recovery') adminAudit(db, admin.id, 'mfa_recovery_used');
          } catch (error) {
            if (error.status === 403) error.status = 401;
            throw error;
          }
        }
        db.prepare('DELETE FROM admin_login_attempts WHERE key_hash=?').run(key);
        db.prepare('DELETE FROM admin_sessions WHERE expires_at<=? OR last_used_at<=?').run(
          Date.now(),
          Date.now() - idleLifetime,
        );
        const previous = readCookie(req);
        if (previous)
          db.prepare('DELETE FROM admin_sessions WHERE token_hash=?').run(adminHash(previous));
        issued = issue(admin);
        adminAudit(db, admin.id, 'login');
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      res.cookie(cookieName, issued.token, { ...cookieOptions, maxAge: absoluteLifetime });
      res.json(issued.session);
    },
  );
  function requireAdmin(req, res, next) {
    const token = readCookie(req);
    const session =
      token &&
      db
        .prepare(
          `SELECT s.*,a.username,coalesce(p.role,'analyst') AS role FROM admin_sessions s
      JOIN admin_accounts a ON a.id=s.admin_id
      LEFT JOIN admin_permissions p ON p.admin_id=a.id
      LEFT JOIN admin_mfa f ON f.admin_id=a.id
      WHERE s.token_hash=? AND s.expires_at>? AND s.last_used_at>? AND a.disabled=0
      AND (f.admin_id IS NULL OR EXISTS (SELECT 1 FROM admin_session_factors v
        WHERE v.token_hash=s.token_hash AND v.factor_version=f.version))`,
        )
        .get(adminHash(token), Date.now(), Date.now() - idleLifetime);
    if (!session) return res.status(401).json({ error: 'Inicia sesión como administrador.' });
    req.admin = session;
    req.adminMfa = mfa;
    req.adminCsrf = adminHash(token + ':csrf');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      !safeEqual(req.headers['x-admin-csrf'], req.adminCsrf)
    )
      return res
        .status(403)
        .json({ error: 'Comprobante de seguridad no válido. Recarga el panel.' });
    db.prepare('UPDATE admin_sessions SET last_used_at=? WHERE token_hash=?').run(
      Date.now(),
      session.token_hash,
    );
    next();
  }
  app.get('/api/admin/me', requireAdmin, (req, res) =>
    res.json({
      username: req.admin.username,
      role: req.admin.role,
      permissions: adminPermissions(req.admin.role),
      mfaEnabled: !!mfa.active(req.admin.admin_id),
      csrf: req.adminCsrf,
      expiresAt: req.admin.expires_at,
    }),
  );
  app.post('/api/admin/logout', requireAdmin, (req, res) => {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash=?').run(req.admin.token_hash);
    adminAudit(db, req.admin.admin_id, 'logout');
    res.clearCookie(cookieName, cookieOptions).json({ ok: true });
  });
  app.post(
    '/api/admin/password',
    requireAdmin,
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 5,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Demasiados intentos. Espera 15 minutos.' },
    }),
    async (req, res) => {
      const input = parse(
        z
          .object({
            currentPassword: z.string().max(128),
            newPassword: passwordSchema,
            code: codeSchema,
          })
          .strict(),
        req.body,
      );
      const admin = await confirmAdminPassword(db, req, input.currentPassword);
      const replacement = await adminPasswordHash(input.newPassword);
      // Password derivation is asynchronous: recheck credentials and session before committing.
      assertAdminSessionCurrent(db, req, admin.password_hash);
      db.exec('BEGIN IMMEDIATE');
      try {
        assertAdminSessionCurrent(db, req, admin.password_hash);
        confirmAdminFactor(db, req, input.code);
        db.prepare('UPDATE admin_accounts SET password_hash=? WHERE id=?').run(
          replacement,
          admin.id,
        );
        db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(admin.id);
        adminAudit(db, admin.id, 'password_changed');
        clearAdminProof(db, admin.id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      res.clearCookie(cookieName, cookieOptions).json({ ok: true });
    },
  );
  const securityLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Demasiados intentos de seguridad. Espera 15 minutos.' },
  });
  app.get('/api/admin/mfa/status', requireAdmin, (req, res) =>
    res.json(mfa.status(req.admin.admin_id)),
  );
  app.post('/api/admin/mfa/setup', requireAdmin, securityLimit, async (req, res) => {
    const input = parse(z.object({ password: z.string().max(128) }).strict(), req.body);
    const admin = await confirmAdminPassword(db, req, input.password);
    db.exec('BEGIN IMMEDIATE');
    try {
      assertAdminSessionCurrent(db, req, admin.password_hash);
      const setup = mfa.start(req.admin.admin_id, req.admin.username, req.admin.token_hash);
      adminAudit(db, req.admin.admin_id, 'mfa_setup');
      clearAdminProof(db, req.admin.admin_id);
      db.exec('COMMIT');
      res.json(setup);
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  });
  for (const action of ['enable', 'disable', 'recovery']) {
    app.post('/api/admin/mfa/' + action, requireAdmin, securityLimit, async (req, res) => {
      const input = parse(
        z.object({ password: z.string().max(128), code: codeSchema }).strict(),
        req.body,
      );
      const admin = await confirmAdminPassword(db, req, input.password);
      let issued, recoveryCodes;
      db.exec('BEGIN IMMEDIATE');
      try {
        assertAdminSessionCurrent(db, req, admin.password_hash);
        if (action === 'enable') {
          recoveryCodes = mfa.enable(admin.id, req.admin.token_hash, input.code);
        } else {
          if (!mfa.active(admin.id))
            throw Object.assign(Error('Primero activa el segundo factor.'), { status: 409 });
          confirmAdminFactor(db, req, input.code);
          if (action === 'disable') mfa.disable(admin.id);
          else recoveryCodes = mfa.regenerate(admin.id);
        }
        db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(admin.id);
        issued = issue(admin);
        adminAudit(
          db,
          admin.id,
          action === 'recovery' ? 'mfa_recovery_regenerated' : 'mfa_' + action,
        );
        clearAdminProof(db, admin.id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      sendSession(res, issued, { recoveryCodes });
    });
  }
  return requireAdmin;
}

function readCookie(req) {
  const value = req.headers.cookie
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(value || '') ? value : null;
}
