export const REPORT_EVIDENCE_MESSAGES = 50;
export const REPORT_EVIDENCE_LIFETIME_MS = 90 * 86400_000;

// Only the conversation between these two participants can be captured, and
// only as part of an explicit report. No automatic access to unrelated chats.
// Caller owns the report/block transaction.
export function captureReportEvidence(db, { reportId, reporterId, targetId, now = Date.now() }) {
  const [first, second] = [reporterId, targetId].sort();
  const conversation = db
    .prepare('SELECT id FROM matches WHERE user_a=? AND user_b=?')
    .get(first, second);
  if (!conversation) return;
  const total = db
    .prepare('SELECT count(*) AS n FROM messages WHERE match_id=?')
    .get(conversation.id).n;
  const messages = db
    .prepare(
      `SELECT id,sender_id,kind,created_at,
    CASE WHEN kind IN ('text','sticker') THEN substr(text,1,1000) ELSE '' END AS text,
    CASE WHEN kind IN ('text','sticker') THEN 0 ELSE length(text) END AS encoded_length
    FROM messages
    WHERE match_id=? ORDER BY created_at DESC,rowid DESC LIMIT ?`,
    )
    .all(conversation.id, REPORT_EVIDENCE_MESSAGES)
    .reverse()
    .map((message) => {
      const kind = ['text', 'sticker', 'image', 'audio'].includes(message.kind)
        ? message.kind
        : 'other';
      return {
        id: message.id,
        side: message.sender_id === reporterId ? 'reporter' : 'reported',
        kind,
        createdAt: message.created_at,
        // Do not duplicate photos/audio, build media URLs or persist arbitrary large payloads.
        ...(['text', 'sticker'].includes(kind)
          ? { text: message.text.slice(0, 1000) }
          : { encodedLength: message.encoded_length }),
      };
    });
  db.prepare(
    `INSERT INTO report_evidence
    (report_id,conversation_id,captured_at,expires_at,total_messages,messages_json)
    VALUES(?,?,?,?,?,?)`,
  ).run(
    reportId,
    conversation.id,
    now,
    now + REPORT_EVIDENCE_LIFETIME_MS,
    total,
    JSON.stringify(messages),
  );
}

export function reportEvidence(db, reportId, now = Date.now()) {
  const row = db
    .prepare('SELECT * FROM report_evidence WHERE report_id=? AND expires_at>?')
    .get(reportId, now);
  if (!row) return null;
  return {
    capturedAt: row.captured_at,
    expiresAt: row.expires_at,
    totalMessages: row.total_messages,
    messages: JSON.parse(row.messages_json),
  };
}

export function ownReportedEvidence(db, userId, now = Date.now()) {
  return db
    .prepare(
      `SELECT e.report_id FROM report_evidence e
    JOIN reports r ON r.id=e.report_id WHERE r.user_id=? AND e.expires_at>?`,
    )
    .all(userId, now)
    .map((row) => {
      const evidence = reportEvidence(db, row.report_id, now);
      return {
        reportId: row.report_id,
        capturedAt: evidence.capturedAt,
        expiresAt: evidence.expiresAt,
        ownMessages: evidence.messages.filter((message) => message.side === 'reporter'),
      };
    });
}
