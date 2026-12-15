import { randomUUID } from 'node:crypto';

export const MESSAGE_RATE_LIMIT = 30;
export const MESSAGE_RATE_WINDOW_MS = 60_000;

// One rolling, account-wide budget for both current and legacy chat endpoints.
// Reserve before asynchronous media checks: parallel requests cannot all pass
// the same allowance, and restarting Node does not reset the budget.
export function createMessageRateLimiter(db, { now = Date.now } = {}) {
  return function consumeMessageBudget(userId) {
    const time = now();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('DELETE FROM message_send_attempts WHERE created_at<=?').run(
        time - MESSAGE_RATE_WINDOW_MS,
      );
      const recent = db
        .prepare(
          'SELECT count(*) AS count,min(created_at) AS oldest FROM message_send_attempts WHERE user_id=?',
        )
        .get(userId);
      if (recent.count >= MESSAGE_RATE_LIMIT)
        throw Object.assign(Error('Demasiados envíos de mensajes. Espera un momento.'), {
          status: 429,
          code: 'MESSAGE_RATE_LIMITED',
          retryAfter: Math.max(
            1,
            Math.ceil((recent.oldest + MESSAGE_RATE_WINDOW_MS - time) / 1000),
          ),
        });
      db.prepare('INSERT INTO message_send_attempts VALUES(?,?,?)').run(randomUUID(), userId, time);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
}
