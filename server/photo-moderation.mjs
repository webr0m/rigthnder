import { createHash, createHmac, randomBytes } from 'node:crypto';
import { securityJson } from './security-http.mjs';
import { securityFlag } from './security-config.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const failure = (status, code, message) => Object.assign(Error(message), { status, code });
export function photoFingerprint(image) {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(image || '');
  if (!match || image.length > 2_800_000)
    throw failure(400, 'PHOTO_INVALID', 'La foto debe ser JPG, PNG o WebP y pesar menos de 2 MB.');
  return sha(Buffer.from(match[2], 'base64'));
}
export function createPhotoModeration(db, config = {}, production = false) {
  const endpoint = config.url ?? process.env.PHOTO_MODERATION_URL ?? '';
  const token = config.token ?? process.env.PHOTO_MODERATION_TOKEN ?? '';
  const required = securityFlag(config.required ?? process.env.PHOTO_MODERATION_REQUIRED, production);
  // A home-hosted detector may be offline. Only registration can opt out of
  // availability errors; explicit rejections, invalid responses and quotas remain enforced.
  const registrationFailOpen = securityFlag(
    config.registrationFailOpen ?? process.env.PHOTO_MODERATION_REGISTRATION_FAIL_OPEN,
    true,
  );
  const policy = config.policy ?? process.env.PHOTO_MODERATION_POLICY ?? 'nudity-v1';
  const send = config.fetch || globalThis.fetch;
  const now = config.now || Date.now;
  const requestsHourly = config.requestsHourly ?? Number(process.env.PHOTO_MODERATION_REQUESTS_HOURLY || 60);
  if (!Number.isInteger(requestsHourly) || requestsHourly < 1 || requestsHourly > 10000)
    throw Error('Invalid photo moderation limit');
  db.prepare('INSERT OR IGNORE INTO security_secrets VALUES (?,?)').run('photo-hmac', randomBytes(32).toString('hex'));
  const secret = db.prepare('SELECT value FROM security_secrets WHERE name=?').get('photo-hmac').value;
  db.prepare('DELETE FROM photo_moderation_cache WHERE expires_at<=?').run(now());
  const unavailable = (registrationFallback = false) =>
    Object.assign(
      failure(503, 'PHOTO_MODERATION_UNAVAILABLE', 'No pudimos comprobar la seguridad de las fotos. Inténtalo más tarde.'),
      { registrationFallback },
    );
  if (endpoint) {
    const url = new URL(endpoint);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.hash)
      throw Error('Invalid private photo moderation URL');
    if (url.protocol === 'http:' && !/^(localhost|127\.0\.0\.1|\[::1\]|photo-moderation)$/.test(url.hostname))
      throw Error('Use HTTPS for remote photo moderation');
  }
  async function inspect(items) {
    if (!endpoint || token.length < 32) throw unavailable(true);
    let result;
    try {
      result = await securityJson(send, endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ policy, photos: items }),
      }, config.timeoutMs ?? 10000);
    } catch (cause) {
      throw unavailable(cause?.securityFailure === 'unavailable');
    }
    if (!result || result.policy !== policy || !Array.isArray(result.results) || result.results.length !== items.length)
      throw unavailable();
    const seen = new Set();
    return items.map((item) => {
      const row = result.results.find((row) => row?.id === item.id);
      if (!row || seen.has(row.id) || !['approved', 'rejected', 'review'].includes(row.verdict))
        throw unavailable();
      seen.add(row.id);
      return { id: item.id, verdict: row.verdict };
    });
  }
  async function health() {
    const base = { configured: !!(endpoint && token.length >= 32), policy, checkedAt: now() };
    if (!base.configured) return { ...base, available: false, code: 'not-configured' };
    try {
      const result = await securityJson(send, new URL('/health', endpoint).href, {
        method: 'GET', headers: { Authorization: 'Bearer ' + token },
      }, config.timeoutMs ?? 10000);
      if (result?.ready !== true) return { ...base, available: false, code: 'invalid-response' };
      if (result.policy !== policy) return { ...base, available: false, code: 'policy-mismatch' };
      return { ...base, available: true, code: 'ready' };
    } catch (error) {
      return { ...base, available: false, code: error.securityFailure === 'unavailable' ? 'unavailable' : 'invalid-response' };
    }
  }
  // Background work uses the very same private endpoint/token/policy. It never
  // treats a registration fallback as a verdict or populates the approval cache.
  async function inspectQueued(image) {
    const id = photoFingerprint(image);
    const [result] = await inspect([{ id, image }]);
    return { ...result, policy };
  }
  async function check(photos, { previous = [], actor = 'local' } = {}) {
    const candidates = [...new Set(photos.filter((photo) => photo && !previous.includes(photo)))];
    if (!candidates.length) return;
    if (!endpoint && !required) return;
    if (candidates.length > 6) throw failure(400, 'PHOTO_INVALID', 'Puedes enviar hasta seis fotos.');
    db.prepare('DELETE FROM photo_moderation_cache WHERE expires_at<=?').run(now());
    db.prepare('DELETE FROM registration_limits WHERE expires_at<=?').run(now());
    const items = [...new Map(candidates.map((image) => {
      const id = photoFingerprint(image);
      return [id, { id, image }];
    })).values()];
    const pending = items.filter((item) => !db.prepare(
      "SELECT 1 FROM photo_moderation_cache WHERE photo_hash=? AND policy=? AND verdict='approved' AND expires_at>?",
    ).get(item.id, policy, now()));
    if (!pending.length) return;
    if (!endpoint || token.length < 32) throw unavailable(true);
    const window = 60 * 60_000;
    const key = createHmac('sha256', secret).update('photo:' + actor + ':' + Math.floor(now() / window)).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      const count = db.prepare('SELECT count FROM registration_limits WHERE key_hash=?').get(key)?.count || 0;
      if (count >= requestsHourly)
        throw failure(429, 'PHOTO_RATE_LIMITED', 'Has enviado demasiadas fotos para analizar. Inténtalo más tarde.');
      db.prepare(`INSERT INTO registration_limits VALUES (?,1,?)
        ON CONFLICT(key_hash) DO UPDATE SET count=count+1`).run(key, (Math.floor(now() / window) + 1) * window);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    for (const verdict of await inspect(pending)) {
      if (verdict.verdict !== 'approved')
        throw failure(422, 'PHOTO_REJECTED', 'Una foto contiene desnudez explícita o no pudo validarse con seguridad. Elige otra foto o contacta con soporte.');
    }
    for (const item of pending)
      db.prepare(`INSERT INTO photo_moderation_cache VALUES (?,?,'approved',?)
        ON CONFLICT(photo_hash,policy) DO UPDATE SET verdict='approved',expires_at=excluded.expires_at`)
        .run(item.id, policy, now() + 24 * 60 * 60_000);
    db.prepare(`DELETE FROM photo_moderation_cache WHERE rowid IN (
      SELECT rowid FROM photo_moderation_cache ORDER BY expires_at DESC LIMIT -1 OFFSET 10000
    )`).run();
  }
  let nextOutageWarning = 0;
  async function checkRegistration(images, options) {
    try {
      await check(images, options);
      // An intentionally optional/unconfigured detector also did no analysis.
      // Do not label that development/configuration bypass as a real check.
      return { checked: !!endpoint || !images.some(Boolean) };
    } catch (error) {
      if (!registrationFailOpen || error.code !== 'PHOTO_MODERATION_UNAVAILABLE' ||
        error.registrationFallback !== true) throw error;
      if (now() >= nextOutageWarning) {
        nextOutageWarning = now() + 60_000;
        (config.warn || console.warn)(
          'OnlyFachos: detector de fotos no disponible; registro permitido sin análisis.',
        );
      }
      // Not an approval: never populate the approval cache for an unchecked photo.
      return { checked: false };
    }
  }
  return { check, checkRegistration, inspectQueued, health, policy, required, registrationFailOpen, configured: !!(endpoint && token.length >= 32) };
}
