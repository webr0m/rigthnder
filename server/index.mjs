import { openDatabase } from './db.mjs';
import { createApp } from './app.mjs';
import { prunePrivateTelemetry } from './privacy-retention.mjs';
process.umask(0o077);
const db = openDatabase();
const port = Number(process.env.PORT || 3000);
const app = createApp(db);
const privacyTimer = setInterval(() => {
  try { prunePrivateTelemetry(db); }
  catch { console.error('OnlyFachos: no se pudo completar la limpieza periódica de telemetría.'); }
}, 60 * 60_000);
privacyTimer.unref();
app.locals.push.start();
app.locals.photoReview.start();
const server = app.listen(port, process.env.HOST || '0.0.0.0', () =>
  console.log(`OnlyFachos listo: http://localhost:${server.address().port}`),
);
function close() {
  clearInterval(privacyTimer);
  const photoReviewClosed = app.locals.photoReview.close();
  server.close(async () => {
    await app.locals.push.close();
    await photoReviewClosed;
    db.close();
    process.exit(0);
  });
}
process.on('SIGTERM', close);
process.on('SIGINT', close);
