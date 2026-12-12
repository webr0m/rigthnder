import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, resolve, relative, isAbsolute, sep } from 'node:path';
import { openDatabase } from '../server/db.mjs';
import { adminPasswordHash, adminAudit } from '../server/admin-auth.mjs';

async function main() {
  process.umask(0o077);
  const [command, username = 'admin'] = process.argv.slice(2);
  if (!['create', 'reset', 'disable'].includes(command) || !/^[a-z0-9._-]{3,64}$/.test(username))
    throw Error(
      'Uso: npm run admin -- <create|reset|disable> [usuario]. Configura DATABASE_PATH. Para create/reset, ADMIN_CREDENTIALS_FILE fuera del repo.',
    );
  if (!process.env.DATABASE_PATH || !existsSync(process.env.DATABASE_PATH))
    throw Error(
      'DATABASE_PATH debe indicar una base existente. Arranca el servidor primero si es una instalación nueva.',
    );
  const db = openDatabase(process.env.DATABASE_PATH);
  try {
    const existing = db.prepare('SELECT id FROM admin_accounts WHERE username=?').get(username);
    if (command === 'disable') {
      if (!existing) throw Error('No existe esa cuenta administrativa.');
      db.exec('BEGIN IMMEDIATE');
      db.prepare('UPDATE admin_accounts SET disabled=1 WHERE id=?').run(existing.id);
      db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(existing.id);
      adminAudit(db, existing.id, 'account_disabled');
      db.exec('COMMIT');
      console.log('Acceso administrativo desactivado y sesiones revocadas.');
    } else {
      if (command === 'create' && existing)
        throw Error('Ya existe; usa reset para cambiar su contraseña.');
      if (command === 'reset' && !existing) throw Error('No existe; usa create.');
      const destination = resolve(process.env.ADMIN_CREDENTIALS_FILE || '');
      const root = resolve('.');
      const relativeDestination = relative(root, destination);
      if (
        !process.env.ADMIN_CREDENTIALS_FILE ||
        (!isAbsolute(relativeDestination) &&
          relativeDestination !== '..' &&
          !relativeDestination.startsWith('..' + sep))
      )
        throw Error(
          'ADMIN_CREDENTIALS_FILE debe estar fuera del proyecto. No guardes credenciales en Git.',
        );
      if (existsSync(destination))
        throw Error('El archivo de credenciales ya existe. Usa otra ruta para no sobrescribirlo.');
      const password = randomBytes(24).toString('base64url');
      const digest = await adminPasswordHash(password);
      mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
      writeFileSync(
        destination,
        `OnlyFachos · administración web\nUsuario: ${username}\nContraseña: ${password}\nAcceso: /admin\nCreado: ${new Date().toISOString()}\nGuarda esta clave en un gestor de contraseñas y elimina este archivo.\n`,
        { mode: 0o600, flag: 'wx' },
      );
      db.exec('BEGIN IMMEDIATE');
      try {
        const id = existing?.id || randomUUID();
        if (existing) {
          db.prepare('UPDATE admin_accounts SET password_hash=?,disabled=0 WHERE id=?').run(
            digest,
            id,
          );
          db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(id);
        } else
          db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(
            id,
            username,
            digest,
            Date.now(),
          );
        adminAudit(db, id, existing ? 'password_reset_cli' : 'account_created_cli');
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        unlinkSync(destination);
        throw error;
      }
      console.log(
        `Cuenta administrativa ${username} preparada. Credenciales privadas: ${destination}`,
      );
    }
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
