import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { settingsOf } from './db.mjs';
import { REFERENCE_RULES, REFERENCE_QUALITIES, referenceProgress } from './reference-rules.mjs';

export function referenceState(db, match, authorId, messages) {
  const targetId = match.user_a === authorId ? match.user_b : match.user_a;
  const submitted = !!db
    .prepare('SELECT 1 FROM profile_references WHERE author_id=? AND target_id=?')
    .get(authorId, targetId);
  return { ...referenceProgress(messages, match.user_a, match.user_b), submitted };
}
// This query also removes blocked or moderated authors from counts and summaries.
function received(db, targetId, viewerId, includeHidden = false) {
  return db
    .prepare(
      `SELECT r.*,u.name AS author_name FROM profile_references r
    JOIN users u ON u.id=r.author_id WHERE r.target_id=? AND r.deleted_at IS NULL
    AND (?=1 OR r.hidden=0) AND u.moderation_status='active'
    AND NOT EXISTS (SELECT 1 FROM blocks b WHERE
      (b.user_id=r.author_id AND b.target_id IN (?,r.target_id)) OR
      (b.target_id=r.author_id AND b.user_id IN (?,r.target_id)))
    ORDER BY r.created_at DESC,r.id DESC`,
    )
    .all(targetId, Number(includeHidden), viewerId, viewerId);
}
function publicRow(row, owner = false) {
  return {
    id: row.id,
    qualities: JSON.parse(row.qualities_json),
    text: row.text_status === 'approved' ? row.text : '',
    author: row.anonymous ? null : { name: row.author_name },
    anonymous: !!row.anonymous,
    createdAt: row.created_at,
    ...(owner ? { hidden: !!row.hidden } : {}),
  };
}
export function mountReferences(app, db, { auth, parse, accessibleMatch, accessibleTarget }) {
  const target = (req) => {
    const person = req.params.id === req.user.id ? req.user : accessibleTarget(req, req.params.id);
    if (person.id !== req.user.id && settingsOf(person).paused) {
      const error = new Error('Este perfil está pausado.');
      error.status = 404;
      throw error;
    }
    return person;
  };
  app.get('/api/people/:id/references', auth, (req, res) => {
    const person = target(req);
    const { offset } = parse(
      z.object({ offset: z.coerce.number().int().min(0).max(100000).default(0) }),
      req.query,
    );
    const rows = received(db, person.id, req.user.id);
    const counts = REFERENCE_QUALITIES.map((q) => ({
      code: q.code,
      count: rows.filter((r) => JSON.parse(r.qualities_json).includes(q.code)).length,
    }))
      .filter((q) => q.count)
      .sort((a, b) => b.count - a.count);
    res.json({
      total: rows.length,
      counts,
      references: rows.slice(offset, offset + 30).map((r) => publicRow(r)),
      offset,
      limit: 30,
    });
  });
  app.get('/api/me/references', auth, (req, res) => {
    const authored = db
      .prepare(
        `SELECT r.*,u.name AS target_name,u.gender AS target_gender FROM profile_references r JOIN users u ON u.id=r.target_id WHERE r.author_id=? AND r.deleted_at IS NULL ORDER BY r.created_at DESC`,
      )
      .all(req.user.id);
    res.json({
      received: received(db, req.user.id, req.user.id, true).map((r) => publicRow(r, true)),
      authored: authored.map((r) => ({
        id: r.id,
        target: { name: r.target_name, gender: r.target_gender },
        qualities: JSON.parse(r.qualities_json),
        text: r.text,
        textStatus: r.text_status,
        anonymous: !!r.anonymous,
        createdAt: r.created_at,
      })),
    });
  });
  app.post('/api/conversations/:id/references', auth, (req, res) => {
    const match = accessibleMatch(req, req.params.id);
    const targetId = match.user_a === req.user.id ? match.user_b : match.user_a;
    accessibleTarget(req, targetId);
    const input = parse(
      z
        .object({
          qualities: z
            .array(z.enum(REFERENCE_QUALITIES.map((q) => q.code)))
            .min(1)
            .max(REFERENCE_RULES.qualities)
            .refine((v) => new Set(v).size === v.length),
          text: z.string().trim().max(REFERENCE_RULES.text).default(''),
          anonymous: z.boolean().default(false),
        })
        .strict(),
      req.body,
    );
    const state = referenceState(
      db,
      match,
      req.user.id,
      db
        .prepare('SELECT sender_id,text,kind,created_at FROM messages WHERE match_id=?')
        .all(match.id),
    );
    if (state.submitted) return res.status(409).json({ error: 'Ya le dejaste una referencia.' });
    if (!state.eligible)
      return res
        .status(403)
        .json({ error: 'Todavía no se cumplen los requisitos para dejar una referencia.' });
    const id = randomUUID();
    const result = db
      .prepare(
        `INSERT INTO profile_references(id,author_id,target_id,qualities_json,text,text_status,anonymous,created_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(author_id,target_id) DO NOTHING`,
      )
      .run(
        id,
        req.user.id,
        targetId,
        JSON.stringify(input.qualities),
        input.text,
        input.text ? 'pending' : 'none',
        Number(input.anonymous),
        Date.now(),
      );
    if (!result.changes) return res.status(409).json({ error: 'Ya le dejaste una referencia.' });
    res.status(201).json({ id, textStatus: input.text ? 'pending' : 'none' });
  });
  app.put('/api/me/references/:id/visibility', auth, (req, res) => {
    const { hidden } = parse(z.object({ hidden: z.boolean() }).strict(), req.body);
    const result = db
      .prepare(
        'UPDATE profile_references SET hidden=? WHERE id=? AND target_id=? AND deleted_at IS NULL',
      )
      .run(Number(hidden), req.params.id, req.user.id);
    if (!result.changes) return res.status(404).json({ error: 'Referencia no disponible.' });
    res.json({ ok: true });
  });
  app.delete('/api/me/references/:id', auth, (req, res) => {
    // Keep the pair constraint after withdrawal. Account deletion removes this row by cascade.
    const result = db
      .prepare(
        "UPDATE profile_references SET deleted_at=?,text='',text_status='none',qualities_json='[]' WHERE id=? AND author_id=? AND deleted_at IS NULL",
      )
      .run(Date.now(), req.params.id, req.user.id);
    if (!result.changes) return res.status(404).json({ error: 'Referencia no disponible.' });
    res.json({ ok: true });
  });
}
