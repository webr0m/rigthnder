import { mkdir, cp, writeFile, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const output = resolve('.deploy', 'rigthnder-' + new Date().toISOString().replace(/[:.]/g, '-'));
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status || 1);
}
run([resolve('node_modules/vite/bin/vite.js'), 'build']);
run([resolve('node_modules/vite/bin/vite.js'), 'build', '--config', 'vite.admin.config.mjs']);
run([resolve('scripts/server-build.mjs')]);
await mkdir(output, { recursive: true });
for (const item of ['server', 'server-build', 'dist', 'admin-dist', 'app.cjs', 'LICENSE'])
  await cp(resolve(item), resolve(output, item), { recursive: true });
await mkdir(resolve(output, 'scripts'), { recursive: true });
for (const item of ['moderation.mjs', 'admin.mjs'])
  await cp(resolve('scripts', item), resolve(output, 'scripts', item));
// Include the separate private service as source, never the local venv, photos or secrets.
await mkdir(resolve(output, 'services/photo-moderation'), { recursive: true });
for (const item of [
  'server.py',
  'policy.py',
  'requirements.txt',
  'Dockerfile',
  'compose.yaml',
  '.dockerignore',
  'Install-Windows.ps1',
  'windows-run.ps1',
])
  await cp(
    resolve('services/photo-moderation', item),
    resolve(output, 'services/photo-moderation', item),
  );
await mkdir(resolve(output, 'docs'), { recursive: true });
for (const item of [
  'REGISTRO-SIMPLIFICADO.md',
  'SEGURIDAD-REGISTRO-FOTOS.md',
  'ADMINISTRACION-WEB.md',
  'MEJORAS-SEGURIDAD-CHAT.md',
  'SOLICITUDES-CONVERSACION.md',
  'SEGURIDAD-ADMINISTRATIVA.md',
  'REANALISIS-FOTOS.md',
])
  await cp(resolve('docs', item), resolve(output, 'docs', item));
const original = JSON.parse(await readFile('package.json', 'utf8'));
const runtime = {
  name: 'rigthnder-server',
  version: original.version,
  private: true,
  type: 'module',
  engines: original.engines,
  scripts: {
    start: 'node --env-file-if-exists=.env server/index.mjs',
    admin: 'node server-build/onlyfachos-admin.cjs',
  },
  dependencies: {},
};
for (const key of [
  'express',
  'cors',
  'helmet',
  'express-rate-limit',
  'zod',
  'nodemailer',
  'web-push',
])
  runtime.dependencies[key] = original.dependencies[key];
await writeFile(resolve(output, 'package.json'), JSON.stringify(runtime, null, 2) + '\n');
await writeFile(
  resolve(output, '.env.example'),
  `NODE_ENV=production
DEMO_ENABLED=true
DATABASE_PATH=/home/jyscqqde/rigthnder-data/rigthnder.sqlite
PUBLIC_URL=https://onlyfachos.webrom.cc
ALLOWED_ORIGINS=https://onlyfachos.webrom.cc,https://rigthnder.webrom.lat,https://localhost,capacitor://localhost
TRUST_PROXY=1
# Mantener false salvo que el origen solo reciba tráfico Cloudflare y elimine cabeceras falsas.
REGISTRATION_TRUST_CLOUDFLARE_COUNTRY=false
REGISTRATION_PROTECTION_ENABLED=true
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
TURNSTILE_HOSTNAMES=onlyfachos.webrom.cc
REGISTRATION_ACCOUNTS_DAILY=5
REGISTRATION_ATTEMPTS_HOURLY=20
PHOTO_MODERATION_URL=
PHOTO_MODERATION_TOKEN=
PHOTO_MODERATION_REQUIRED=true
PHOTO_MODERATION_REGISTRATION_FAIL_OPEN=true
PHOTO_MODERATION_POLICY=nudity-v1
PHOTO_MODERATION_REQUESTS_HOURLY=60
MAIL_TRANSPORT=
MAIL_FROM=
SENDMAIL_PATH=/usr/sbin/sendmail
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=https://onlyfachos.webrom.cc/api/auth/google/callback
CANONICAL_HOST=onlyfachos.webrom.cc
LEGACY_HOST=rigthnder.webrom.lat
# Solo al crear/restablecer el administrador web: archivo privado fuera del proyecto.
ADMIN_CREDENTIALS_FILE=
# Clave de cifrado 2FA privada, fuera del proyecto; crear sin sobrescribir.
ADMIN_MFA_KEY_FILE=
`,
);
await writeFile(
  resolve(output, 'DEPLOYMENT.txt'),
  `OnlyFachos ${runtime.version} · Namecheap/cPanel\n\n` +
    `This archive contains application files only. It deliberately does not include the live .env or SQLite database.\n` +
    `For an upgrade, back up the current app and database, replace server/, server-build/, dist/, admin-dist/, app.cjs, package.json and scripts/, preserve .env and the database, run npm install, then restart the existing Passenger app.\n` +
    `The web administration console is served at /admin from admin-dist/; it is separate from the native app. Provision its account with scripts/admin.mjs or server-build/onlyfachos-admin.cjs. Never place its credentials inside this application directory.\n` +
    `Do not upload .env.example over the live .env. It is only a reference for a fresh installation.\n` +
    `Before exposing registration, configure Turnstile keys/allowed hostnames. PHOTO_MODERATION_REGISTRATION_FAIL_OPEN=true allows signup during private-detector outages and enqueues saved photos for reanalysis without recording an image approval. Explicit rejected/review verdicts, malformed answers and upload limits still block synchronous uploads. Profile/chat image uploads fail closed. Service sources and docs/SEGURIDAD-REGISTRO-FOTOS.md are included; copying them does not start the private service. Never copy the moderation token or Turnstile secret to the client bundle.\n` +
    `Provision ADMIN_MFA_KEY_FILE outside the app using the admin CLI mfa-key command; never replace an existing key. Administrators enroll their own authenticator from Security and retain recovery codes privately. New conversation requests, shared message limits, report evidence and photo reviews are enforced by this backend.\n`,
);
console.log(output);
