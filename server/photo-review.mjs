import { randomUUID } from 'node:crypto';
import { photoFingerprint } from './photo-moderation.mjs';

const MINUTE = 60_000;
const RETRY_MAX = 60 * MINUTE;
const GLOBAL_LEASE = 120_000;
const JOB_LEASE = 90_000;
export const PHOTO_REVIEW_INTERVAL = 30_000;
const backoff = (attempt) => Math.min(RETRY_MAX, MINUTE * 2 ** Math.min(10, Math.max(0, attempt - 1)));

// References only, never a second copy of photos. No remote image fetching.
function sources(user) {
  const community = JSON.parse(user.community_json || '{}');
  const list = [user.photo, ...(community.photos || [])];
  return [...new Map(list.filter((image) => typeof image === 'string' && image.startsWith('data:image/'))
    .map((image) => {
      try { return [photoFingerprint(image), image]; } catch { return null; }
    }).filter(Boolean)).entries()].map(([hash, image]) => ({ hash, image }));
}

export function createPhotoReview(db, photos, config = {}) {
  const now = config.now || Date.now;
  const batchSize = config.batchSize ?? 5;
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 10)
    throw Error('Invalid photo review batch size');
  const userFor = (id) => db.prepare('SELECT * FROM users WHERE id=?').get(id);
  const caseFor = (id) => db.prepare('SELECT * FROM profile_photo_reviews WHERE id=?').get(id);
  let timer, running, closed = false, started = false;
  db.prepare(`INSERT OR IGNORE INTO photo_review_worker
    VALUES('primary',NULL,0,0,0,NULL,'unknown')`).run();

  // Caller owns the profile/decision transaction. Recompute slot masks on every
  // profile write so reordering cannot expose a hidden original or hide another.
  function sync(userId) {
    const user = userFor(userId);
    if (!user) return;
    const current = sources(user);
    const hashes = new Set(current.map((photo) => photo.hash));
    const cases = db.prepare('SELECT * FROM profile_photo_reviews WHERE user_id=?').all(userId);
    for (const item of cases)
      if (!hashes.has(item.photo_hash))
        db.prepare('DELETE FROM profile_photo_reviews WHERE id=?').run(item.id);
    const retained = cases.filter((item) => hashes.has(item.photo_hash));
    const hidden = new Set(retained.filter((item) => item.hidden).map((item) => item.photo_hash));
    const isHidden = (image) => {
      if (!image?.startsWith('data:image/')) return false;
      try { return hidden.has(photoFingerprint(image)); } catch { return false; }
    };
    const community = JSON.parse(user.community_json || '{}');
    const state = {
      primaryHidden: isHidden(user.photo),
      hiddenIndices: (community.photos || []).flatMap((image, index) => isHidden(image) ? [index] : []),
      pending: retained.filter((item) => ['pending', 'processing'].includes(item.status)).length,
      review: retained.filter((item) => item.status === 'review').length,
      rejected: retained.filter((item) => item.status === 'rejected').length,
    };
    db.prepare('UPDATE users SET photo_review_json=? WHERE id=?').run(JSON.stringify(state), userId);
  }
  function wake() {
    if (started && !closed) queueMicrotask(() => drain().catch(warn));
  }
  // Caller owns the registration transaction; failed account creation cannot
  // leave a job, and an account deletion cascades all its moderation references.
  function enqueueRegistration(userId, images, result) {
    if (result?.checked !== false) return;
    const user = userFor(userId);
    if (!user || user.demo || user.seed) return;
    const submitted = new Set(images);
    for (const { hash, image } of sources(user)) {
      if (!submitted.has(image)) continue;
      db.prepare(`INSERT OR IGNORE INTO profile_photo_reviews
        (id,user_id,photo_hash,policy,status,hidden,attempts,next_attempt_at,created_at,updated_at,version,source,last_error)
        VALUES(?,?,?,?,'pending',0,0,?,?,?,?, 'automatic','')`)
        .run(randomUUID(), userId, hash, photos.policy, now(), now(), now(), randomUUID());
    }
    sync(userId);
    wake();
  }
  function due() {
    return db.prepare(`SELECT q.* FROM profile_photo_reviews q JOIN users u ON u.id=q.user_id
      WHERE u.demo=0 AND u.seed=0 AND u.moderation_status='active' AND
      ((q.status='pending' AND q.next_attempt_at<=?) OR (q.status='processing' AND q.lease_until<=?))
      ORDER BY q.next_attempt_at,q.created_at,q.id LIMIT 1`).get(now(), now());
  }
  function acquire(token) {
    if (!due()) return false;
    return !!db.prepare(`UPDATE photo_review_worker SET lease_token=?,lease_until=?
      WHERE id='primary' AND lease_until<=? AND next_run_at<=?`)
      .run(token, now() + GLOBAL_LEASE, now(), now()).changes;
  }
  function claim(globalToken) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const owns = db.prepare(`UPDATE photo_review_worker SET lease_until=?
        WHERE id='primary' AND lease_token=? AND lease_until>?`).run(now() + GLOBAL_LEASE, globalToken, now());
      const item = owns.changes ? due() : null;
      if (!item) { db.exec('COMMIT'); return null; }
      const token = randomUUID();
      db.prepare(`UPDATE profile_photo_reviews SET status='processing',attempts=attempts+1,
        lease_token=?,lease_until=?,updated_at=?,version=? WHERE id=?`)
        .run(token, now() + JOB_LEASE, now(), randomUUID(), item.id);
      sync(item.user_id);
      db.exec('COMMIT');
      const claimed = caseFor(item.id);
      return claimed ? { ...claimed, lease_token: token } : null;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function recordHealth(token, health) {
    const previous = db.prepare("SELECT failures FROM photo_review_worker WHERE id='primary'").get();
    const failures = health.available ? 0 : previous.failures + 1;
    db.prepare(`UPDATE photo_review_worker SET failures=?,next_run_at=?,last_health_at=?,last_health_code=?
      WHERE id='primary' AND lease_token=?`)
      .run(failures, health.available ? 0 : now() + backoff(failures), now(), health.code, token);
  }
  function finish(item, result, errorCode = '') {
    db.exec('BEGIN IMMEDIATE');
    try {
      const current = caseFor(item.id);
      if (!current || current.status !== 'processing' ||
          current.lease_token !== item.lease_token || current.lease_until <= now()) {
        db.exec('COMMIT'); return false;
      }
      const user = userFor(item.user_id);
      if (!user || !sources(user).some((photo) => photo.hash === item.photo_hash)) {
        db.prepare('DELETE FROM profile_photo_reviews WHERE id=?').run(item.id);
        if (user) sync(user.id);
        db.exec('COMMIT'); return false;
      }
      if (result) {
        if (result.verdict !== 'approved')
          db.prepare('DELETE FROM photo_moderation_cache WHERE photo_hash=? AND policy=?')
            .run(item.photo_hash, result.policy);
        db.prepare(`UPDATE profile_photo_reviews SET status=?,hidden=?,policy=?,checked_at=?,
          updated_at=?,version=?,lease_token=NULL,lease_until=NULL,last_error='',source='automatic' WHERE id=?`)
          .run(result.verdict, result.verdict === 'approved' ? 0 : 1, result.policy, now(), now(), randomUUID(), item.id);
      } else {
        db.prepare(`UPDATE profile_photo_reviews SET status='pending',next_attempt_at=?,
          updated_at=?,version=?,lease_token=NULL,lease_until=NULL,last_error=? WHERE id=?`)
          .run(now() + backoff(current.attempts), now(), randomUUID(), errorCode, item.id);
      }
      sync(user.id);
      db.exec('COMMIT'); return true;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  async function work() {
    const token = randomUUID();
    const outcome = { processed: 0, available: null };
    if (closed || !acquire(token)) return outcome;
    try {
      const health = await photos.health();
      recordHealth(token, health);
      outcome.available = health.available;
      if (!health.available || closed) return outcome;
      for (let index = 0; index < batchSize && !closed; index++) {
        const item = claim(token);
        if (!item) break;
        const user = userFor(item.user_id);
        const photo = user && sources(user).find((photo) => photo.hash === item.photo_hash);
        if (!photo) { finish(item, null, 'removed'); continue; }
        try {
          const result = await photos.inspectQueued(photo.image);
          if (finish(item, result)) outcome.processed++;
        } catch (error) {
          const code = error.registrationFallback === true ? 'unavailable' : 'invalid-response';
          finish(item, null, code);
          recordHealth(token, { available: false, code });
          break;
        }
      }
      return outcome;
    } finally {
      db.prepare(`UPDATE photo_review_worker SET lease_token=NULL,lease_until=0
        WHERE id='primary' AND lease_token=?`).run(token);
    }
  }
  function drain() {
    if (!running) running = work().finally(() => { running = null; });
    return running;
  }
  function warn() {
    (config.warn || console.warn)('OnlyFachos: no se pudo completar la revisión pendiente de fotos.');
  }
  function status() {
    const rows = db.prepare(`SELECT status,count(*) AS count FROM profile_photo_reviews GROUP BY status`).all();
    const worker = db.prepare(`SELECT next_run_at,last_health_at,last_health_code FROM photo_review_worker WHERE id='primary'`).get();
    return { counts: Object.fromEntries(rows.map((row) => [row.status, row.count])),
      worker: { ...worker, intervalSeconds: PHOTO_REVIEW_INTERVAL / 1000, batchSize },
      configured: photos.configured, policy: photos.policy };
  }
  function preview(id) {
    const item = caseFor(id);
    const user = item && userFor(item.user_id);
    if (!item || !user || user.demo || user.seed)
      throw Object.assign(Error('Revisión no disponible.'), { status: 404 });
    const photo = sources(user).find((photo) => photo.hash === item.photo_hash);
    if (!photo) throw Object.assign(Error('La foto ya no está en el perfil.'), { status: 409 });
    return {
      id: item.id, userId: item.user_id, version: item.version, status: item.status,
      hidden: !!item.hidden, source: item.source, policy: item.policy,
      attempts: item.attempts, createdAt: item.created_at, checkedAt: item.checked_at,
      image: photo.image,
    };
  }
  // Caller owns reauthentication + decision + audit transaction. A late model
  // result loses its lease and cannot overwrite an explicit human decision.
  function decide(id, version, verdict) {
    if (!['approved', 'rejected'].includes(verdict))
      throw Object.assign(Error('Decisión no válida.'), { status: 400 });
    const view = preview(id);
    if (view.version !== version)
      throw Object.assign(Error('La revisión cambió. Vuelve a consultar la foto.'), { status: 409 });
    if (verdict !== 'approved') {
      const item = caseFor(id);
      db.prepare('DELETE FROM photo_moderation_cache WHERE photo_hash=? AND policy=?')
        .run(item.photo_hash, photos.policy);
    }
    db.prepare(`UPDATE profile_photo_reviews SET status=?,hidden=?,source='manual',policy=?,
      checked_at=?,updated_at=?,version=?,lease_token=NULL,lease_until=NULL,last_error='' WHERE id=?`)
      .run(verdict, verdict === 'approved' ? 0 : 1, photos.policy, now(), now(), randomUUID(), id);
    sync(view.userId);
    return view.userId;
  }
  function recheck(userId) {
    const user = userFor(userId);
    if (!user || user.demo || user.seed)
      throw Object.assign(Error('Usuario no encontrado.'), { status: 404 });
    let count = 0;
    for (const photo of sources(user)) {
      const existing = db.prepare('SELECT * FROM profile_photo_reviews WHERE user_id=? AND photo_hash=?')
        .get(userId, photo.hash);
      if (existing?.source === 'manual') continue;
      if (existing) {
        db.prepare(`UPDATE profile_photo_reviews SET status='pending',policy=?,next_attempt_at=?,
          updated_at=?,version=?,lease_token=NULL,lease_until=NULL,last_error='' WHERE id=?`)
          .run(photos.policy, now(), now(), randomUUID(), existing.id);
      } else {
        db.prepare(`INSERT INTO profile_photo_reviews
          (id,user_id,photo_hash,policy,status,hidden,attempts,next_attempt_at,created_at,updated_at,version,source,last_error)
          VALUES(?,?,?,?,'pending',0,0,?,?,?,?,'automatic','')`)
          .run(randomUUID(), userId, photo.hash, photos.policy, now(), now(), now(), randomUUID());
      }
      count++;
    }
    sync(userId);
    db.prepare(`UPDATE photo_review_worker SET next_run_at=0,failures=0 WHERE id='primary' AND lease_until<=?`).run(now());
    wake();
    return count;
  }
  async function health() {
    const result = await photos.health();
    db.prepare(`UPDATE photo_review_worker SET last_health_at=?,last_health_code=? WHERE id='primary'`)
      .run(now(), result.code);
    if (result.available) {
      db.prepare(`UPDATE photo_review_worker SET next_run_at=0,failures=0 WHERE id='primary' AND lease_until<=?`).run(now());
      wake();
    }
    return result;
  }
  return {
    enqueueRegistration, sync, drain, status, preview, decide, recheck, health,
    start() {
      if (started || closed) return;
      started = true;
      timer = setInterval(() => drain().catch(warn), PHOTO_REVIEW_INTERVAL);
      timer.unref();
      wake();
    },
    async close() { closed = true; clearInterval(timer); await running?.catch(() => {}); },
  };
}
