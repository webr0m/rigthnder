import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import {
  mountAdminAuth, adminAudit, confirmAdminPassword, confirmAdminFactor,
  clearAdminProof, assertAdminSessionCurrent,
} from './admin-auth.mjs';
import { canAdmin, requireAdminPermission } from './admin-permissions.mjs';
import { administrativeProfile, registrationMetadata } from './registration-metadata.mjs';
import { eraseAccount } from './account-deletion.mjs';
import { PRESENCE_WINDOW } from './activity.mjs';
import { prunePrivateTelemetry } from './privacy-retention.mjs';
import { reportEvidence } from './report-evidence.mjs';
import { mountPhotoReviewAdmin } from './photo-review-admin.mjs';

const DAY = 86400_000;
const real = 'u.demo=0 AND u.seed=0';
const realPair = 'a.demo=0 AND a.seed=0 AND b.demo=0 AND b.seed=0';
const liveWhere = `p.visible=1 AND p.heartbeat_at>? AND s.expires_at>?
  AND u.moderation_status='active' AND (u.email_verification_required=0 OR u.email_verified_at IS NOT NULL)
  AND ${real}`;
const liveFrom = `FROM app_presence p JOIN sessions s ON s.token_hash=p.session_hash
  JOIN users u ON u.id=p.user_id`;
const conversations = `WITH conversations AS (
  SELECT m.id,m.user_a,m.user_b,m.created_at,a.name AS name_a,b.name AS name_b,
    a.email AS email_a,b.email AS email_b,
    count(msg.id) AS message_count,count(DISTINCT msg.sender_id) AS senders,
    coalesce(sum(msg.sender_id=m.user_a),0) AS messages_a,
    coalesce(sum(msg.sender_id=m.user_b),0) AS messages_b,
    max(msg.created_at) AS last_message_at,
    (SELECT count(*) FROM conversation_reads r WHERE r.conversation_id=m.id) AS opened_by,
    (SELECT count(*) FROM date_invitations d WHERE d.conversation_id=m.id) AS invitations,
    (SELECT count(*) FROM date_proposals d WHERE d.conversation_id=m.id AND d.status='accepted') AS confirmed_dates
  FROM matches m JOIN users a ON a.id=m.user_a JOIN users b ON b.id=m.user_b
  LEFT JOIN messages msg ON msg.match_id=m.id
  WHERE ${realPair}
  GROUP BY m.id
)`;
const pagination = {
  limit: z.coerce.number().int().min(1).max(50).default(25),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
};
const scalar = (db, sql, ...args) => db.prepare(sql).get(...args).n;
const isoDay = (time) => new Date(time).toISOString().slice(0, 10);
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

export function mountAdministration(app, db, config) {
  const { parse } = config;
  const requireAdmin = mountAdminAuth(app, db, config);
  app.use('/api/admin', requireAdmin);
  const routes = [
    ['GET', /^\/summary\/?$/, 'summary'],
    ['GET', /^\/live\/?$/, 'live'],
    ['GET', /^\/users(?:\/[^/]+)?\/?$/, 'users'],
    ['GET', /^\/conversations\/?$/, 'conversations'],
    ['GET', /^\/reports\/?$/, 'reports'],
    ['POST', /^\/reports\/[^/]+\/evidence\/?$/, 'evidence'],
    ['GET', /^\/audit\/?$/, 'audit'],
    ['DELETE', /^\/users\/[^/]+\/?$/, 'deleteUsers'],
    ['GET', /^\/photo-reviews\/?$/, 'photos'],
    ['POST', /^\/photo-reviews\/service\/?$/, 'photos'],
    ['POST', /^\/photo-reviews\/[^/]+\/(?:preview|decision)\/?$/, 'photos'],
    ['POST', /^\/users\/[^/]+\/photo-review\/?$/, 'photos'],
  ];
  // Deny unlisted administrative routes by default, including direct API calls.
  app.use('/api/admin', (req, res, next) => {
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    const route = routes.find(([verb, path]) => verb === method && path.test(req.path));
    if (!route) return res.status(404).json({ error: 'Ruta administrativa no encontrada.' });
    return requireAdminPermission(route[2])(req, res, next);
  });
  let cleanedAt = 0;
  app.use('/api/admin', (_req, _res, next) => {
    const now = Date.now();
    if (now - cleanedAt > 3_600_000) {
      prunePrivateTelemetry(db, now);
      cleanedAt = now;
    }
    next();
  });
  mountPhotoReviewAdmin(app, db, config);
  app.get('/api/admin/summary', (req, res) => {
    const { days } = parse(
      z.object({
        days: z.coerce
          .number()
          .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
          .default(30),
      }),
      req.query,
    );
    const now = Date.now();
    const today = isoDay(now);
    const start = Date.parse(today + 'T00:00:00Z') - (days - 1) * DAY;
    const since = isoDay(start);
    const users = db
      .prepare(
        `SELECT count(*) AS total,
      sum(moderation_status='active') AS enabled,sum(moderation_status='suspended') AS suspended,
      sum(moderation_status='blocked') AS blocked,
      sum(email_verified_at IS NOT NULL) AS verified,
      sum(email_verification_required=1 AND email_verified_at IS NULL) AS pendingVerification,
      sum(google_sub IS NOT NULL) AS googleLinked,
      sum(length(trim(bio))>0) AS withIntroduction,
      sum(created_at>=?) AS registeredInPeriod
      FROM users u WHERE ${real}`,
      )
      .get(new Date(start).toISOString());
    for (const key of Object.keys(users)) users[key] ??= 0;
    const activity = {};
    for (const [key, length] of [
      ['daily', 1],
      ['weekly', 7],
      ['monthly', 30],
    ])
      activity[key] = scalar(
        db,
        `SELECT count(DISTINCT d.user_id) AS n FROM app_activity_daily d
        JOIN users u ON u.id=d.user_id WHERE ${real} AND d.day>=?`,
        isoDay(Date.parse(today + 'T00:00:00Z') - (length - 1) * DAY),
      );
    const interactions = db
      .prepare(
        `${conversations} SELECT count(*) AS conversations,
      coalesce(sum(message_count>0),0) AS started,coalesce(sum(senders=2),0) AS mutual,
      coalesce(sum(opened_by>0),0) AS opened,coalesce(sum(message_count),0) AS messages,
      coalesce(sum(confirmed_dates),0) AS confirmedDates,
      coalesce(sum(created_at>=?),0) AS conversationsInPeriod
      FROM conversations`,
      )
      .get(start);
    interactions.messagesInPeriod = scalar(
      db,
      `SELECT count(*) AS n FROM messages msg
      JOIN matches m ON m.id=msg.match_id JOIN users a ON a.id=m.user_a JOIN users b ON b.id=m.user_b
      WHERE ${realPair} AND msg.created_at>=?`,
      start,
    );
    interactions.swipes = scalar(
      db,
      `SELECT count(*) AS n FROM swipes w
      JOIN users a ON a.id=w.user_id JOIN users b ON b.id=w.target_id WHERE ${realPair}`,
    );
    interactions.profileVisits = scalar(
      db,
      `SELECT count(*) AS n FROM profile_visits v
      JOIN users a ON a.id=v.viewer_id JOIN users b ON b.id=v.target_id WHERE ${realPair}`,
    );
    interactions.blocks = scalar(
      db,
      `SELECT count(*) AS n FROM blocks w
      JOIN users a ON a.id=w.user_id JOIN users b ON b.id=w.target_id WHERE ${realPair}`,
    );
    const dailyRows = (sql, ...args) =>
      new Map(
        db
          .prepare(sql)
          .all(...args)
          .map((r) => [r.day, r.n]),
      );
    const registrations = dailyRows(
      `SELECT substr(created_at,1,10) AS day,count(*) AS n
      FROM users u WHERE ${real} AND created_at>=? GROUP BY day`,
      new Date(start).toISOString(),
    );
    const active = dailyRows(
      `SELECT d.day,count(*) AS n FROM app_activity_daily d JOIN users u ON u.id=d.user_id
      WHERE ${real} AND d.day>=? GROUP BY d.day`,
      since,
    );
    const messages = dailyRows(
      `SELECT strftime('%Y-%m-%d',msg.created_at/1000,'unixepoch') AS day,count(*) AS n
      FROM messages msg JOIN matches m ON m.id=msg.match_id JOIN users a ON a.id=m.user_a
      JOIN users b ON b.id=m.user_b WHERE ${realPair} AND msg.created_at>=? GROUP BY day`,
      start,
    );
    const timeline = Array.from({ length: days }, (_, i) => {
      const day = isoDay(start + i * DAY);
      return {
        day,
        registrations: registrations.get(day) || 0,
        active: active.get(day) || 0,
        messages: messages.get(day) || 0,
      };
    });
    const groups = (column) =>
      db
        .prepare(
          `SELECT coalesce(nullif(${column},''),'Sin indicar') AS label,
      count(*) AS count FROM users u WHERE ${real} GROUP BY label ORDER BY count DESC,label LIMIT 15`,
        )
        .all();
    const safety = {
      pendingReports: scalar(
        db,
        `SELECT count(*) AS n FROM reports r JOIN users u ON u.id=r.target_id
        WHERE ${real} AND r.status IN ('pending','reviewing')`,
      ),
      pendingReferences: scalar(
        db,
        `SELECT count(*) AS n FROM profile_references r
        JOIN users a ON a.id=r.author_id JOIN users b ON b.id=r.target_id
        WHERE ${realPair} AND r.deleted_at IS NULL AND r.text_status='pending'`,
      ),
      feedback: scalar(
        db,
        `SELECT count(*) AS n FROM beta_feedback f JOIN users u ON u.id=f.user_id WHERE ${real}`,
      ),
    };
    adminAudit(db, req.admin.admin_id, 'summary_view');
    res.json({
      generatedAt: now,
      days,
      timezone: 'UTC',
      users,
      activity,
      interactions,
      safety,
      timeline,
      demographics: {
        cities: groups('u.city'),
        genders: groups('u.gender'),
        intentions: groups('u.intention'),
      },
      measurementStartedAt: db
        .prepare('SELECT min(first_at) AS value FROM app_activity_daily')
        .get().value,
      definitions: {
        presenceWindowSeconds: PRESENCE_WINDOW / 1000,
        activity:
          'Usuarios únicos con app en primer plano, por días UTC; solo clientes actualizados.',
        history:
          'Cifras de registros e interacciones conservadas en la base activa. Borrar cuentas o bloquear conversaciones puede reducirlas.',
        opened:
          'Conversaciones con al menos un comprobante de lectura; no demuestra que se leyera cada mensaje.',
        location: 'Ciudad declarada y, en registros nuevos, IP/país aproximado. No se recoge GPS.',
      },
    });
  });
  app.get('/api/admin/live', (req, res) => {
    const now = Date.now();
    const rows = db
      .prepare(
        `SELECT u.id,u.name,u.city,p.platform,p.screen,p.heartbeat_at
      ${liveFrom} WHERE ${liveWhere} ORDER BY p.heartbeat_at DESC,u.id`,
      )
      .all(now - PRESENCE_WINDOW, now);
    const seen = new Set();
    const users = rows.filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
    adminAudit(db, req.admin.admin_id, 'live_view');
    res.json({
      generatedAt: now,
      total: users.length,
      sessions: rows.length,
      users: users.slice(0, 100),
      truncated: users.length > 100,
      windowSeconds: PRESENCE_WINDOW / 1000,
    });
  });
  app.get('/api/admin/users', (req, res) => {
    const input = parse(
      z.object({
        ...pagination,
        q: z.string().trim().max(160).default(''),
        status: z.enum(['all', 'active', 'suspended', 'blocked']).default('all'),
        verified: z.enum(['all', 'yes', 'no']).default('all'),
        sort: z.enum(['newest', 'oldest', 'seen']).default('newest'),
        ip: z.string().trim().max(45).default(''),
      }),
      req.query,
    );
    const clauses = [real];
    const args = [];
    if (input.ip) {
      clauses.push(`EXISTS(SELECT 1 FROM registration_metadata r WHERE r.user_id=u.id
        AND r.ip=? AND r.captured_at>?)`);
      args.push(input.ip, Date.now() - 90 * DAY);
    }
    if (input.q) {
      clauses.push(`(u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\'
        OR u.city LIKE ? ESCAPE '\\' OR u.id=?)`);
      args.push(...Array(3).fill('%' + escapeLike(input.q) + '%'), input.q);
    }
    if (input.status !== 'all') {
      clauses.push('u.moderation_status=?');
      args.push(input.status);
    }
    if (input.verified !== 'all')
      clauses.push('u.email_verified_at IS ' + (input.verified === 'yes' ? 'NOT NULL' : 'NULL'));
    const where = clauses.join(' AND ');
    const sort = {
      newest: 'u.created_at DESC',
      oldest: 'u.created_at ASC',
      seen: 'u.last_seen DESC',
    }[input.sort];
    const users = db
      .prepare(
        `SELECT u.id,u.name,u.email,u.city,u.gender,u.birthdate,u.created_at,
      u.last_seen,u.moderation_status AS status,u.email_verified_at AS verifiedAt,
      (SELECT count(*) FROM messages msg WHERE msg.sender_id=u.id) AS messages,
      (SELECT count(*) FROM matches m WHERE m.user_a=u.id OR m.user_b=u.id) AS conversations
      FROM users u WHERE ${where} ORDER BY ${sort},u.id LIMIT ? OFFSET ?`,
      )
      .all(...args, input.limit, input.offset);
    adminAudit(db, req.admin.admin_id, 'users_list');
    res.json({
      users,
      total: scalar(db, `SELECT count(*) AS n FROM users u WHERE ${where}`, ...args),
      limit: input.limit,
      offset: input.offset,
    });
  });
  app.get('/api/admin/users/:id', (req, res) => {
    const user = db.prepare(`SELECT * FROM users u WHERE ${real} AND id=?`).get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    const id = user.id;
    const counts = {
      messagesSent: scalar(db, 'SELECT count(*) AS n FROM messages WHERE sender_id=?', id),
      messagesReceived: scalar(
        db,
        `SELECT count(*) AS n FROM messages msg JOIN matches m ON m.id=msg.match_id
        WHERE (m.user_a=? OR m.user_b=?) AND msg.sender_id<>?`,
        id,
        id,
        id,
      ),
      conversations: scalar(
        db,
        'SELECT count(*) AS n FROM matches WHERE user_a=? OR user_b=?',
        id,
        id,
      ),
      swipesSent: scalar(db, 'SELECT count(*) AS n FROM swipes WHERE user_id=?', id),
      swipesReceived: scalar(db, 'SELECT count(*) AS n FROM swipes WHERE target_id=?', id),
      visitsReceived: scalar(db, 'SELECT count(*) AS n FROM profile_visits WHERE target_id=?', id),
      reportsReceived: scalar(db, 'SELECT count(*) AS n FROM reports WHERE target_id=?', id),
      blocksReceived: scalar(db, 'SELECT count(*) AS n FROM blocks WHERE target_id=?', id),
      referrals: scalar(
        db,
        'SELECT count(*) AS n FROM affiliate_registrations WHERE affiliate_id=?',
        id,
      ),
    };
    adminAudit(db, req.admin.admin_id, 'user_view', id);
    const registration = registrationMetadata(db, id);
    res.json({
      profile: administrativeProfile(user),
      registration,
      sameRegistrationIpCount: registration?.ip
        ? scalar(
            db,
            `SELECT count(*) AS n
        FROM registration_metadata r JOIN users u ON u.id=r.user_id
        WHERE ${real} AND r.ip=? AND r.captured_at>?`,
            registration.ip,
            Date.now() - 90 * DAY,
          )
        : null,
      status: user.moderation_status,
      moderationUntil: user.moderation_until,
      lastApiAt: user.last_seen || null,
      role: user.moderation_role,
      canDelete: user.moderation_role === 'user' && canAdmin(req, 'deleteUsers'),
      counts,
      activity: db
        .prepare(
          'SELECT day,first_at,last_at FROM app_activity_daily WHERE user_id=? ORDER BY day DESC LIMIT 90',
        )
        .all(id),
    });
  });
  app.get('/api/admin/conversations', (req, res) => {
    const input = parse(
      z.object({
        ...pagination,
        user: z.string().max(80).default(''),
        state: z.enum(['all', 'empty', 'started', 'mutual']).default('all'),
      }),
      req.query,
    );
    const clauses = ['1=1'];
    const args = [];
    if (input.user) {
      clauses.push('(user_a=? OR user_b=?)');
      args.push(input.user, input.user);
    }
    if (input.state === 'empty') clauses.push('message_count=0');
    if (input.state === 'started') clauses.push('message_count>0');
    if (input.state === 'mutual') clauses.push('senders=2');
    const where = clauses.join(' AND ');
    const rows = db
      .prepare(
        `${conversations} SELECT * FROM conversations WHERE ${where}
      ORDER BY coalesce(last_message_at,created_at) DESC,id LIMIT ? OFFSET ?`,
      )
      .all(...args, input.limit, input.offset);
    adminAudit(db, req.admin.admin_id, 'conversations_list');
    res.json({
      conversations: rows,
      total: scalar(
        db,
        `${conversations} SELECT count(*) AS n FROM conversations WHERE ${where}`,
        ...args,
      ),
      limit: input.limit,
      offset: input.offset,
    });
  });
  app.get('/api/admin/reports', (req, res) => {
    const input = parse(z.object({
      ...pagination,
      status: z.enum(['all', 'pending', 'reviewing', 'resolved', 'dismissed']).default('pending'),
    }), req.query);
    const where = `${realPair}${input.status === 'all' ? '' : ' AND r.status=?'}`;
    const args = input.status === 'all' ? [] : [input.status];
    const from = `FROM reports r JOIN users a ON a.id=r.user_id JOIN users b ON b.id=r.target_id
      WHERE ${where}`;
    const reports = db.prepare(`SELECT r.id,r.reason,r.details,r.status,r.created_at,
      a.name AS reporter_name,b.name AS target_name,
      EXISTS(SELECT 1 FROM report_evidence e WHERE e.report_id=r.id AND e.expires_at>?) AS has_evidence
      ${from} ORDER BY r.created_at DESC,r.id DESC LIMIT ? OFFSET ?`)
      .all(Date.now(), ...args, input.limit, input.offset);
    adminAudit(db, req.admin.admin_id, 'reports_list');
    res.json({
      reports, total: scalar(db, `SELECT count(*) AS n ${from}`, ...args),
      limit: input.limit, offset: input.offset,
    });
  });
  // Explicit action, not embedded in lists/user records. Uses web-only admin
  // authentication, same-origin/CSRF checks and an audit before disclosing text.
  app.post('/api/admin/reports/:id/evidence', async (req, res) => {
    const input = parse(z.object({
      password: z.string().max(128).default(''),
      code: z.string().trim().max(64).default(''),
    }).strict(), req.body);
    const report = db.prepare(`SELECT r.id,r.target_id FROM reports r
      JOIN users a ON a.id=r.user_id JOIN users b ON b.id=r.target_id
      WHERE r.id=? AND ${realPair}`).get(req.params.id);
    if (!report) return res.status(404).json({ error: 'Denuncia no encontrada.' });
    const admin = req.adminMfa.active(req.admin.admin_id)
      ? await confirmAdminPassword(db, req, input.password) : null;
    let evidence;
    db.exec('BEGIN IMMEDIATE');
    try {
      const currentHash = admin?.password_hash ||
        db.prepare('SELECT password_hash FROM admin_accounts WHERE id=?').get(req.admin.admin_id)?.password_hash;
      assertAdminSessionCurrent(db, req, currentHash || '');
      if (admin) {
        confirmAdminFactor(db, req, input.code);
      }
      // Re-read after reauthentication in case the report expired/was removed.
      evidence = reportEvidence(db, report.id);
      adminAudit(db, req.admin.admin_id, 'report_evidence_view', report.target_id,
        `Denuncia ${report.id}; ${evidence?.messages.length ?? 0} mensajes conservados.`);
      if (admin) clearAdminProof(db, req.admin.admin_id);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    res.json({ evidence });
  });
  app.get('/api/admin/audit', (req, res) => {
    const input = parse(z.object(pagination), req.query);
    const audit = db
      .prepare(
        `SELECT log.id,a.username,log.action,log.target_user_id,log.created_at,log.reason
      FROM admin_audit log LEFT JOIN admin_accounts a ON a.id=log.admin_id
      ORDER BY log.created_at DESC,log.rowid DESC LIMIT ? OFFSET ?`,
      )
      .all(input.limit, input.offset);
    res.json({
      audit,
      total: scalar(db, 'SELECT count(*) AS n FROM admin_audit'),
      limit: input.limit,
      offset: input.offset,
    });
  });
  app.delete(
    '/api/admin/users/:id',
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 5,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Demasiados intentos de eliminación. Espera 15 minutos.' },
    }),
    async (req, res) => {
      const input = parse(
        z
          .object({
            confirmUserId: z.string().min(1).max(80),
            reason: z.string().trim().min(5).max(300),
            password: z.string().max(128),
            code: z.string().trim().max(64).default(''),
          })
          .strict(),
        req.body,
      );
      if (input.confirmUserId !== req.params.id)
        return res.status(400).json({ error: 'El identificador de confirmación no coincide.' });
      const admin = await confirmAdminPassword(db, req, input.password);
      const user = db
        .prepare(`SELECT id,moderation_role FROM users u WHERE ${real} AND id=?`)
        .get(req.params.id);
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
      if (user.moderation_role !== 'user')
        return res.status(403).json({
          error:
            'Las cuentas del equipo están protegidas. Revoca su rol desde la consola del servidor antes de eliminarlas.',
        });
      db.exec('BEGIN IMMEDIATE');
      try {
        assertAdminSessionCurrent(db, req, admin.password_hash);
        const latest = db.prepare('SELECT moderation_role FROM users WHERE id=?').get(user.id);
        if (!latest) throw Object.assign(Error('Usuario no encontrado.'), { status: 404 });
        if (latest.moderation_role !== 'user')
          throw Object.assign(Error('La cuenta pasó a estar protegida. No se eliminó.'), { status: 403 });
        confirmAdminFactor(db, req, input.code);
        adminAudit(db, req.admin.admin_id, 'account_deleted', user.id, input.reason);
        eraseAccount(db, user.id);
        clearAdminProof(db, req.admin.admin_id);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      res.json({ ok: true });
    },
  );
}
