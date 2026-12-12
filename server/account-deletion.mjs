// Caller owns the transaction. Shared by self-service and administrative deletion.
export function eraseAccount(db, userId) {
  db.prepare(
    `UPDATE moderation_audit SET
    actor_user_id=CASE WHEN actor_user_id=? THEN '' ELSE actor_user_id END,
    target_user_id=CASE WHEN target_user_id=? THEN '' ELSE target_user_id END,
    report_id='',reason='Cuenta eliminada.',metadata_json='{}'
    WHERE actor_user_id=? OR target_user_id=?`,
  ).run(userId, userId, userId, userId);
  db.prepare('DELETE FROM oauth_link_tickets WHERE user_id=?').run(userId);
  db.prepare('DELETE FROM oauth_states WHERE link_user_id=?').run(userId);
  db.prepare('DELETE FROM users WHERE id=?').run(userId);
}
