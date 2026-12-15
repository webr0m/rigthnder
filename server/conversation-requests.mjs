import { randomUUID } from 'node:crypto';

export const CONTACT_WINDOW_MS = 24 * 60 * 60_000;
export const CONTACT_REQUEST_LIMIT = 10;
const fail = (message, code, status = 403) => Object.assign(Error(message), { status, code });

export function createConversationRequests(db, { now = Date.now } = {}) {
  const rowFor = (id) =>
    db.prepare('SELECT * FROM conversation_requests WHERE conversation_id=?').get(id);
  function assertParticipant(match, userId) {
    if (![match.user_a, match.user_b].includes(userId))
      throw fail('Conversación no disponible.', 'CONVERSATION_REQUEST_FORBIDDEN', 404);
  }
  function assertPairAvailable(a, b) {
    const [first, second] = [a, b].sort();
    if (
      db.prepare('SELECT 1 FROM declined_contacts WHERE user_a=? AND user_b=?').get(first, second)
    )
      throw fail(
        'Esta solicitud está cerrada. No puedes volver a contactar con este perfil.',
        'CONVERSATION_REQUEST_DECLINED',
      );
  }
  function state(match, userId) {
    const row = rowFor(match.id);
    const status = row?.status || 'accepted';
    const direction = row ? (row.sender_id === userId ? 'outgoing' : 'incoming') : null;
    return {
      status,
      direction,
      introductionSent: !!row?.introduction_sent,
      canSendText:
        status === 'accepted' ||
        (status === 'pending' && direction === 'outgoing' && !row.introduction_sent),
      canSendMedia: status === 'accepted',
      canRespond: status === 'pending' && direction === 'incoming',
    };
  }
  function assertAccepted(match) {
    const row = rowFor(match.id);
    if (!row || row.status === 'accepted') return;
    throw fail(
      row.status === 'declined'
        ? 'Esta solicitud está cerrada.'
        : 'Primero deben aceptar la solicitud de conversación.',
      row.status === 'declined' ? 'CONVERSATION_REQUEST_DECLINED' : 'CONVERSATION_REQUEST_PENDING',
    );
  }
  function assertCanSend(match, userId, kind) {
    assertParticipant(match, userId);
    const row = rowFor(match.id);
    if (!row || row.status === 'accepted') return;
    if (row.status === 'declined')
      throw fail('Esta solicitud está cerrada.', 'CONVERSATION_REQUEST_DECLINED');
    if (kind !== 'text')
      throw fail(
        'Hasta aceptar la solicitud solo se permite una presentación de texto.',
        'CONVERSATION_REQUEST_PENDING',
      );
    if (row.sender_id === userId && row.introduction_sent)
      throw fail(
        'Tu presentación ya fue enviada. Espera a que la otra persona acepte.',
        'CONVERSATION_REQUEST_PENDING',
      );
    // A text reply by the recipient is deliberate acceptance for older clients
    // without request buttons. Reading/opening/archiving never grants consent.
  }
  function create(match, senderId) {
    assertParticipant(match, senderId);
    assertPairAvailable(match.user_a, match.user_b);
    db.prepare(
      `INSERT INTO conversation_requests
      (conversation_id,sender_id,status,introduction_sent,created_at)
      VALUES(?,?,'pending',0,?)`,
    ).run(match.id, senderId, now());
  }
  function visible(match, userId) {
    const row = rowFor(match.id);
    return !row || row.sender_id === userId || row.introduction_sent || row.status !== 'pending';
  }
  function writeMessage(match, userId, kind, text) {
    const time = now();
    db.exec('BEGIN IMMEDIATE');
    try {
      // Recheck after asynchronous media moderation and under the write lock.
      assertPairAvailable(match.user_a, match.user_b);
      assertCanSend(match, userId, kind);
      const row = rowFor(match.id);
      if (row?.status === 'pending') {
        if (row.sender_id === userId) {
          db.prepare('DELETE FROM contact_request_attempts WHERE created_at<=?').run(
            time - CONTACT_WINDOW_MS,
          );
          const recent = db
            .prepare(
              `SELECT count(*) AS n,min(created_at) AS oldest
            FROM contact_request_attempts WHERE user_id=?`,
            )
            .get(userId);
          if (recent.n >= CONTACT_REQUEST_LIMIT)
            throw Object.assign(
              fail(
                'Puedes iniciar hasta 10 solicitudes en 24 horas. Inténtalo más tarde.',
                'CONTACT_REQUEST_LIMITED',
                429,
              ),
              {
                retryAfter: Math.max(
                  1,
                  Math.ceil((recent.oldest + CONTACT_WINDOW_MS - time) / 1000),
                ),
              },
            );
          db.prepare('INSERT INTO contact_request_attempts VALUES(?,?,?)').run(
            randomUUID(),
            userId,
            time,
          );
          db.prepare(
            'UPDATE conversation_requests SET introduction_sent=1 WHERE conversation_id=?',
          ).run(match.id);
        } else {
          db.prepare(
            `UPDATE conversation_requests SET status='accepted',responded_at=?
            WHERE conversation_id=?`,
          ).run(time, match.id);
        }
      }
      const id = randomUUID();
      db.prepare(
        `INSERT INTO messages(id,match_id,sender_id,text,created_at,kind)
        VALUES(?,?,?,?,?,?)`,
      ).run(id, match.id, userId, text.trim(), time, kind);
      db.exec('COMMIT');
      return id;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function answer(match, userId, accept) {
    assertParticipant(match, userId);
    db.exec('BEGIN IMMEDIATE');
    try {
      const row = rowFor(match.id);
      if (!row || row.status !== 'pending')
        throw fail('Esta solicitud ya fue respondida.', 'CONVERSATION_REQUEST_ANSWERED', 409);
      if (row.sender_id === userId)
        throw fail('Solo la otra persona puede responder.', 'CONVERSATION_REQUEST_FORBIDDEN');
      const time = now();
      db.prepare(
        'UPDATE conversation_requests SET status=?,responded_at=? WHERE conversation_id=?',
      ).run(accept ? 'accepted' : 'declined', time, match.id);
      if (!accept) {
        const [a, b] = [match.user_a, match.user_b].sort();
        db.prepare('INSERT OR IGNORE INTO declined_contacts VALUES(?,?,?,?)').run(
          a,
          b,
          userId,
          time,
        );
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return state(match, userId);
  }
  return {
    state,
    create,
    visible,
    assertPairAvailable,
    assertAccepted,
    assertCanSend,
    writeMessage,
    answer,
  };
}
