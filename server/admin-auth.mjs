import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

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
  const account = db.prepare('SELECT * FROM admin_accounts WHERE id=?').get(req.admin.admin_id);
  const valid = await verifyPassword(password, account?.password_hash);
  const active =
    account &&
    db
      .prepare(
        `SELECT 1 FROM admin_sessions s
    JOIN admin_accounts a ON a.id=s.admin_id WHERE s.token_hash=? AND s.expires_at>?
    AND s.last_used_at>? AND a.disabled=0 AND a.password_hash=?`,
      )
      .get(req.admin.token_hash, Date.now(), Date.now() - idleLifetime, account.password_hash);
  if (!valid || !active)
    throw Object.assign(Error('Confirma tu contraseña administrativa o vuelve a iniciar sesión.'), {
      status: 403,
    });
}

// No account is created automatically, and ordinary app/moderator sessions never grant access.
export function mountAdminAuth(app, db, { production, origins, parse }) {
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
          })
          .strict(),
        req.body,
      );
      const now = Date.now();
      const key = adminHash(input.username);
      db.prepare('DELETE FROM admin_login_attempts WHERE expires_at<=?').run(now);
      const attempts = db
        .prepare('SELECT count FROM admin_login_attempts WHERE key_hash=?')
        .get(key);
      if (attempts?.count >= 5) {
        res.set('Retry-After', '900');
        return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
      }
      db.prepare(
        `INSERT INTO admin_login_attempts VALUES(?,1,?)
      ON CONFLICT(key_hash) DO UPDATE SET count=count+1`,
      ).run(key, now + 15 * 60_000);
      const admin = db
        .prepare('SELECT * FROM admin_accounts WHERE username=? AND disabled=0')
        .get(input.username);
      const valid = await verifyPassword(input.password, admin?.password_hash);
      const latest = admin && db.prepare('SELECT * FROM admin_accounts WHERE id=?').get(admin.id);
      if (!admin || !valid || latest?.disabled || latest?.password_hash !== admin.password_hash)
        return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      db.prepare('DELETE FROM admin_login_attempts WHERE key_hash=?').run(key);
      db.prepare('DELETE FROM admin_sessions WHERE expires_at<=? OR last_used_at<=?').run(
        now,
        now - idleLifetime,
      );
      const token = randomBytes(32).toString('hex');
      const previous = readCookie(req);
      if (previous)
        db.prepare('DELETE FROM admin_sessions WHERE token_hash=?').run(adminHash(previous));
      db.prepare('INSERT INTO admin_sessions VALUES(?,?,?,?,?)').run(
        adminHash(token),
        admin.id,
        now,
        now,
        now + absoluteLifetime,
      );
      adminAudit(db, admin.id, 'login');
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: absoluteLifetime });
      res.json({
        username: admin.username,
        csrf: adminHash(token + ':csrf'),
        expiresAt: now + absoluteLifetime,
      });
    },
  );
  function requireAdmin(req, res, next) {
    const token = readCookie(req);
    const session =
      token &&
      db
        .prepare(
          `SELECT s.*,a.username FROM admin_sessions s
      JOIN admin_accounts a ON a.id=s.admin_id
      WHERE s.token_hash=? AND s.expires_at>? AND s.last_used_at>? AND a.disabled=0`,
        )
        .get(adminHash(token), Date.now(), Date.now() - idleLifetime);
    if (!session) return res.status(401).json({ error: 'Inicia sesión como administrador.' });
    req.admin = session;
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
          })
          .strict(),
        req.body,
      );
      const admin = db.prepare('SELECT * FROM admin_accounts WHERE id=?').get(req.admin.admin_id);
      if (!(await verifyPassword(input.currentPassword, admin.password_hash)))
        return res.status(403).json({ error: 'La contraseña actual no es correcta.' });
      const replacement = await adminPasswordHash(input.newPassword);
      // Password derivation is asynchronous: recheck credentials and session before committing.
      const active = db
        .prepare(
          `SELECT 1 FROM admin_sessions s JOIN admin_accounts a ON a.id=s.admin_id
      WHERE s.token_hash=? AND s.expires_at>? AND s.last_used_at>? AND a.disabled=0 AND a.password_hash=?`,
        )
        .get(req.admin.token_hash, Date.now(), Date.now() - idleLifetime, admin.password_hash);
      if (!active)
        return res.status(401).json({ error: 'Tu sesión cambió. Inicia sesión de nuevo.' });
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE admin_accounts SET password_hash=? WHERE id=?').run(
          replacement,
          admin.id,
        );
        db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(admin.id);
        adminAudit(db, admin.id, 'password_changed');
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      res.clearCookie(cookieName, cookieOptions).json({ ok: true });
    },
  );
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
