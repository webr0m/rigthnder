import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import {
  adminAudit, confirmAdminPassword, assertAdminSessionCurrent, confirmAdminFactor, clearAdminProof,
} from './admin-auth.mjs';

export function mountPhotoReviewAdmin(app, db, { parse, photoReview }) {
  const credentials = {
    password: z.string().max(128),
    code: z.string().trim().max(64).default(''),
  };
  app.get('/api/admin/photo-reviews', (req, res) => {
    const query = parse(z.object({
      status: z.enum(['attention', 'all', 'pending', 'processing', 'approved', 'rejected', 'review']).default('attention'),
      limit: z.coerce.number().int().min(1).max(50).default(25),
      offset: z.coerce.number().int().min(0).max(100000).default(0),
    }), req.query);
    const filter = query.status === 'attention'
      ? " AND q.source='automatic' AND q.status IN ('review','rejected')"
      : query.status === 'all' ? '' : ' AND q.status=?';
    const args = ['attention', 'all'].includes(query.status) ? [] : [query.status];
    const from = `FROM profile_photo_reviews q JOIN users u ON u.id=q.user_id WHERE u.demo=0 AND u.seed=0${filter}`;
    const reviews = db.prepare(`SELECT q.id,q.user_id AS userId,u.name,q.status,q.hidden,q.source,q.policy,
      q.attempts,q.next_attempt_at AS nextAttemptAt,q.created_at AS createdAt,q.checked_at AS checkedAt,q.last_error AS lastError
      ${from} ORDER BY q.created_at DESC,q.id LIMIT ? OFFSET ?`).all(...args, query.limit, query.offset);
    adminAudit(db, req.admin.admin_id, 'photo_reviews_list');
    res.json({ reviews, total: db.prepare(`SELECT count(*) AS n ${from}`).get(...args).n,
      limit: query.limit, offset: query.offset, ...photoReview.status() });
  });
  app.post('/api/admin/photo-reviews/service', rateLimit({
    windowMs: 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Espera un momento antes de comprobar otra vez el detector.' },
  }), async (req, res) => {
    const health = await photoReview.health();
    adminAudit(db, req.admin.admin_id, 'photo_service_check', null, health.code);
    res.json(health);
  });
  app.post('/api/admin/photo-reviews/:id/preview', async (req, res) => {
    const input = parse(z.object(credentials).strict(), req.body);
    const admin = await confirmAdminPassword(db, req, input.password);
    let preview;
    db.exec('BEGIN IMMEDIATE');
    try {
      assertAdminSessionCurrent(db, req, admin.password_hash);
      preview = photoReview.preview(req.params.id);
      confirmAdminFactor(db, req, input.code);
      adminAudit(db, req.admin.admin_id, 'photo_review_view', preview.userId, 'Revisión ' + preview.id);
      clearAdminProof(db, req.admin.admin_id);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    res.json(preview);
  });
  app.post('/api/admin/photo-reviews/:id/decision', async (req, res) => {
    const input = parse(z.object({
      ...credentials, version: z.string().uuid(), verdict: z.enum(['approved', 'rejected']),
      reason: z.string().trim().min(5).max(300),
    }).strict(), req.body);
    const admin = await confirmAdminPassword(db, req, input.password);
    db.exec('BEGIN IMMEDIATE');
    try {
      assertAdminSessionCurrent(db, req, admin.password_hash);
      const current = photoReview.preview(req.params.id);
      if (current.version !== input.version)
        throw Object.assign(Error('La revisión cambió. Vuelve a consultar la foto.'), { status: 409 });
      confirmAdminFactor(db, req, input.code);
      const userId = photoReview.decide(req.params.id, input.version, input.verdict);
      adminAudit(db, req.admin.admin_id, 'photo_review_' + input.verdict, userId,
        'Revisión ' + req.params.id + ': ' + input.reason);
      clearAdminProof(db, req.admin.admin_id);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    res.json({ ok: true });
  });
  app.post('/api/admin/users/:id/photo-review', async (req, res) => {
    const input = parse(z.object({
      ...credentials, reason: z.string().trim().min(5).max(300),
    }).strict(), req.body);
    const admin = await confirmAdminPassword(db, req, input.password);
    let queued;
    db.exec('BEGIN IMMEDIATE');
    try {
      assertAdminSessionCurrent(db, req, admin.password_hash);
      // Validate the user and preserve manual decisions before spending a factor.
      queued = photoReview.recheck(req.params.id);
      confirmAdminFactor(db, req, input.code);
      adminAudit(db, req.admin.admin_id, 'photo_review_queued', req.params.id, input.reason);
      clearAdminProof(db, req.admin.admin_id);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    res.json({ queued });
  });
}
