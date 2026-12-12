import { z } from 'zod';
import { prunePrivateTelemetry } from './privacy-retention.mjs';

export const PRESENCE_WINDOW = 90_000;

export function mountActivity(app, db, { auth, parse }) {
  let cleanedAt = 0;
  app.post('/api/activity/presence', auth, (req, res) => {
    const input = parse(
      z
        .object({
          visible: z.boolean(),
          platform: z.enum(['android', 'ios', 'web']),
          screen: z.enum(['community', 'chat', 'profile', 'other']),
        })
        .strict(),
      req.body,
    );
    if (req.user.demo || req.user.seed) return res.json({ ok: true });
    const now = Date.now();
    if (now - cleanedAt > 3_600_000) {
      prunePrivateTelemetry(db, now);
      cleanedAt = now;
    }
    db.prepare(
      `INSERT INTO app_presence VALUES(?,?,?,?,?,?)
      ON CONFLICT(session_hash) DO UPDATE SET heartbeat_at=excluded.heartbeat_at,
        visible=excluded.visible,platform=excluded.platform,screen=excluded.screen`,
    ).run(req.sessionHash, req.user.id, now, Number(input.visible), input.platform, input.screen);
    if (input.visible) {
      const day = new Date(now).toISOString().slice(0, 10);
      db.prepare(
        `INSERT INTO app_activity_daily VALUES(?,?,?,?)
        ON CONFLICT(user_id,day) DO UPDATE SET last_at=excluded.last_at`,
      ).run(req.user.id, day, now, now);
    }
    res.json({ ok: true });
  });
}
