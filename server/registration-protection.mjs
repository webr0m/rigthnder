import { createHash, createHmac, randomBytes } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { securityJson } from './security-http.mjs';
import { securityFlag } from './security-config.mjs';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const TICKET_TTL = 10 * 60_000;
const sha = (value) => createHash('sha256').update(value).digest('hex');
const proofSchema = z.object({
  ticket: z.string().regex(/^[a-f0-9]{64}$/),
  token: z.string().min(1).max(2048),
});
const emailSchema = z.email().max(160);
const error = (status, code, message, retryAfter) =>
  Object.assign(Error(message), { status, code, retryAfter });
const unavailable = () =>
  error(
    503,
    'REGISTRATION_SECURITY_UNAVAILABLE',
    'La protección del registro no está disponible. Inténtalo más tarde.',
  );
const invalid = () =>
  error(
    403,
    'REGISTRATION_CAPTCHA_REQUIRED',
    'Completa de nuevo la verificación de seguridad. Si usas una app antigua, actualízala.',
  );

export function canonicalRegistrationEmail(email) {
  let [name, domain] = email.trim().toLowerCase().split('@');
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') name = name.split('+')[0].replaceAll('.', '');
  return name + '@' + domain;
}

export function createRegistrationProtection(db, config = {}, production = false) {
  const enabled = securityFlag(config.enabled ?? process.env.REGISTRATION_PROTECTION_ENABLED, production);
  const siteKey = config.siteKey ?? process.env.TURNSTILE_SITE_KEY ?? '';
  const secretKey = config.secretKey ?? process.env.TURNSTILE_SECRET_KEY ?? '';
  const publicUrl = config.publicUrl ?? process.env.PUBLIC_URL ?? 'http://localhost:3000';
  const hosts = config.hostnames ?? (process.env.TURNSTILE_HOSTNAMES || new URL(publicUrl).hostname).split(',');
  const hostnames = new Set(hosts.map((value) => value.trim().toLowerCase()).filter(Boolean));
  const configured = !!(siteKey && secretKey && hostnames.size &&
    (!production || (publicUrl.startsWith('https://') && !/^[123]x0{5}/.test(siteKey))));
  const now = config.now || Date.now;
  const send = config.fetch || globalThis.fetch;
  const configuredLimit = (value, environment, fallback) => {
    const number = value ?? (process.env[environment] ? Number(process.env[environment]) : fallback);
    if (!Number.isInteger(number) || number < 1 || number > 10000)
      throw Error('Invalid registration limit: ' + environment);
    return number;
  };
  const accountsDaily = configuredLimit(config.accountsDaily, 'REGISTRATION_ACCOUNTS_DAILY', 5);
  const attemptsHourly = configuredLimit(config.attemptsHourly, 'REGISTRATION_ATTEMPTS_HOURLY', 20);
  db.prepare('INSERT OR IGNORE INTO security_secrets VALUES (?,?)').run('registration-hmac', randomBytes(32).toString('hex'));
  const secret = db.prepare('SELECT value FROM security_secrets WHERE name=?').get('registration-hmac').value;
  const digest = (scope, value) => createHmac('sha256', secret).update(scope + ':' + value).digest('hex');
  const ipOf = (req) => ipKeyGenerator(req.ip || req.socket?.remoteAddress || 'unknown', 56);
  function cleanup(checkCapacity = true) {
    for (const table of ['registration_limits', 'registration_challenges', 'registration_tokens'])
      db.prepare(`DELETE FROM ${table} WHERE expires_at<=?`).run(now());
    if (checkCapacity && (db.prepare('SELECT count(*) AS n FROM registration_challenges').get().n > 5000 ||
      db.prepare('SELECT count(*) AS n FROM registration_limits').get().n > 50000))
      throw unavailable();
  }
  function counters(definitions) {
    return definitions.map(([scope, value, window, limit]) => ({
      key: digest(scope, value + ':' + Math.floor(now() / window)),
      until: (Math.floor(now() / window) + 1) * window,
      limit,
    }));
  }
  function consume(items, reserve = true) {
    for (const item of items) {
      const count = db.prepare('SELECT count FROM registration_limits WHERE key_hash=?').get(item.key)?.count || 0;
      if (count >= item.limit)
        throw error(429, 'REGISTRATION_RATE_LIMITED', 'Demasiados registros desde esta red o correo. Inténtalo más tarde.', Math.max(1, Math.ceil((item.until - now()) / 1000)));
    }
    if (reserve) for (const item of items)
      db.prepare(`INSERT INTO registration_limits VALUES (?,1,?)
        ON CONFLICT(key_hash) DO UPDATE SET count=count+1`).run(item.key, item.until);
  }
  function atomic(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  function beforeBody(req, _res, next) {
    if (!enabled || req.method !== 'POST') return next();
    try {
      cleanup();
      atomic(() => consume(counters([
        ['attempt-hour', ipOf(req), HOUR, attemptsHourly],
        ['attempt-day', ipOf(req), DAY, config.attemptsDaily ?? 80],
      ])));
      next();
    } catch (e) {
      next(e);
    }
  }
  function challenge(req, email) {
    if (!enabled) return { enabled: false };
    if (!configured) throw unavailable();
    if (!emailSchema.safeParse(email).success) throw error(400, 'REGISTRATION_EMAIL_INVALID', 'Escribe un correo válido.');
    cleanup();
    atomic(() => consume(counters([['challenge', ipOf(req), HOUR, config.challengesHourly ?? 30]])));
    const ticket = randomBytes(32).toString('hex');
    const expiresAt = now() + TICKET_TTL;
    db.prepare('INSERT INTO registration_challenges VALUES (?,?,?,?,NULL)').run(
      sha(ticket), digest('ip', ipOf(req)), digest('email', canonicalRegistrationEmail(email)), expiresAt,
    );
    return { enabled: true, ticket, expiresAt, widgetUrl: new URL('/api/auth/registration-widget', publicUrl).toString() };
  }
  function widget(req) {
    if (!configured) throw unavailable();
    const row = typeof req.query.ticket === 'string' && /^[a-f0-9]{64}$/.test(req.query.ticket)
      ? db.prepare('SELECT * FROM registration_challenges WHERE ticket_hash=? AND expires_at>? AND used_at IS NULL')
        .get(sha(req.query.ticket), now()) : null;
    if (!row || row.ip_hash !== digest('ip', ipOf(req))) throw invalid();
    return { siteKey, ticket: req.query.ticket };
  }
  async function verify(req, email) {
    if (!enabled) return;
    if (!configured) throw unavailable();
    if (req.body?.website) throw invalid();
    const proof = proofSchema.safeParse(req.body?.registrationProof);
    if (!proof.success) throw invalid();
    const { ticket, token } = proof.data;
    cleanup();
    atomic(() => consume(counters([
      ['email-attempt', canonicalRegistrationEmail(email), HOUR, config.emailAttemptsHourly ?? 10],
    ])));
    atomic(() => {
      const changed = db.prepare(`UPDATE registration_challenges SET used_at=? WHERE ticket_hash=?
        AND ip_hash=? AND email_hash=? AND expires_at>? AND used_at IS NULL`).run(
        now(), sha(ticket), digest('ip', ipOf(req)), digest('email', canonicalRegistrationEmail(email)), now(),
      ).changes;
      if (!changed) throw invalid();
      if (!db.prepare('INSERT OR IGNORE INTO registration_tokens VALUES (?,?)').run(sha(token), now() + TICKET_TTL).changes)
        throw invalid();
    });
    let result;
    try {
      result = await securityJson(send, 'https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: secretKey, response: token, remoteip: req.ip }),
      }, config.timeoutMs ?? 8000);
    } catch {
      throw unavailable();
    }
    if (!result || typeof result !== 'object') throw unavailable();
    const timestamp = typeof result.challenge_ts === 'string' ? Date.parse(result.challenge_ts) : NaN;
    if (result.success !== true || result.action !== 'register' || result.cdata !== ticket ||
      typeof result.hostname !== 'string' || !hostnames.has(result.hostname.toLowerCase()) || !Number.isFinite(timestamp) ||
      now() - timestamp > 300_000 || timestamp > now() + 30_000)
      throw invalid();
    consume(counters([
      ['account-ip', ipOf(req), DAY, accountsDaily],
      ['account-email', canonicalRegistrationEmail(email), DAY, 1],
    ]), false);
  }
  // Called INSIDE account creation's transaction, shared by all Node processes.
  function recordAccount(req, email) {
    if (!enabled) return;
    consume(counters([
      ['account-ip', ipOf(req), DAY, accountsDaily],
      ['account-email', canonicalRegistrationEmail(email), DAY, 1],
    ]));
  }
  cleanup(false);
  return { enabled, configured, beforeBody, challenge, widget, verify, recordAccount };
}
