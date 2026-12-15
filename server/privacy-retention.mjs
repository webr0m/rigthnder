const DAY = 86400_000;
export function prunePrivateTelemetry(db, now = Date.now()) {
  db.prepare('DELETE FROM admin_mfa_pending WHERE expires_at<=?').run(now);
  db.prepare('DELETE FROM contact_request_attempts WHERE created_at<=?').run(now - DAY);
  db.prepare('DELETE FROM message_send_attempts WHERE created_at<=?').run(now - 60_000);
  db.prepare('DELETE FROM report_evidence WHERE expires_at<=?').run(now);
  db.prepare('DELETE FROM app_presence WHERE heartbeat_at<?').run(now - 180_000);
  db.prepare('DELETE FROM app_activity_daily WHERE day<?').run(
    new Date(now - 89 * DAY).toISOString().slice(0, 10),
  );
  db.prepare('DELETE FROM registration_metadata WHERE captured_at<=?').run(now - 90 * DAY);
  db.prepare('DELETE FROM admin_audit WHERE created_at<?').run(now - 180 * DAY);
  db.prepare('DELETE FROM admin_sessions WHERE expires_at<=? OR last_used_at<=?').run(
    now,
    now - 30 * 60_000,
  );
  db.prepare('DELETE FROM admin_login_attempts WHERE expires_at<=?').run(now);
}
