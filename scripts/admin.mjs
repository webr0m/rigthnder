import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, resolve, relative, isAbsolute, sep } from 'node:path';
import { openDatabase } from '../server/db.mjs';
import { adminPasswordHash, adminAudit } from '../server/admin-auth.mjs';
import { ADMIN_ROLES } from '../server/admin-permissions.mjs';

function privateDestination(variable) {
  const destination = resolve(process.env[variable] || '');
  const inside = relative(resolve('.'), destination);
  if (
    !process.env[variable] ||
    (!isAbsolute(inside) && inside !== '..' && !inside.startsWith('..' + sep))
  )
    throw Error(variable + ' debe estar fuera del proyecto. No guardes secretos en Git.');
  if (existsSync(destination))
    throw Error('El archivo privado ya existe. Usa otra ruta para no sobrescribirlo.');
  return destination;
}

async function main() {
  process.umask(0o077);
  const [command, username = 'admin', argument] = process.argv.slice(2);
  if (command === 'mfa-key') {
    if (process.argv.slice(2).length !== 1) throw Error('Uso: npm run admin -- mfa-key');
    const destination = privateDestination('ADMIN_MFA_KEY_FILE');
    mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
    writeFileSync(destination, randomBytes(32).toString('base64') + '\n', {
      mode: 0o600,
      flag: 'wx',
    });
    console.log('Clave de cifrado 2FA creada en archivo privado: ' + destination);
    return;
  }
  if (
    process.argv.slice(2).length > 3 ||
    !['create', 'reset', 'disable', 'role', 'reset-mfa'].includes(command) ||
    !/^[a-z0-9._-]{3,64}$/.test(username) ||
    (command === 'create' && argument && !ADMIN_ROLES.includes(argument)) ||
    (command === 'role' && !ADMIN_ROLES.includes(argument)) ||
    (command === 'reset-mfa' && argument !== 'CONFIRMAR-2FA') ||
    (['reset', 'disable'].includes(command) && argument)
  )
    throw Error(
      'Uso: admin create [usuario] [owner|support|analyst], reset [usuario], disable [usuario], role [usuario] <rol>, reset-mfa [usuario] CONFIRMAR-2FA. Configura DATABASE_PATH y archivos privados fuera del repo.',
    );
  if (!process.env.DATABASE_PATH || !existsSync(process.env.DATABASE_PATH))
    throw Error(
      'DATABASE_PATH debe indicar una base existente. Arranca el servidor primero si es una instalación nueva.',
    );
  const db = openDatabase(process.env.DATABASE_PATH);
  try {
    const existing = db.prepare('SELECT id FROM admin_accounts WHERE username=?').get(username);
    if (['disable', 'role', 'reset-mfa'].includes(command)) {
      if (!existing) throw Error('No existe esa cuenta administrativa.');
      db.exec('BEGIN IMMEDIATE');
      try {
        if (command === 'disable')
          db.prepare('UPDATE admin_accounts SET disabled=1 WHERE id=?').run(existing.id);
        if (command === 'role')
          db.prepare(
            `INSERT INTO admin_permissions VALUES(?,?)
            ON CONFLICT(admin_id) DO UPDATE SET role=excluded.role`,
          ).run(existing.id, argument);
        if (command === 'reset-mfa') {
          for (const table of ['admin_mfa_pending', 'admin_recovery_codes', 'admin_mfa'])
            db.prepare(`DELETE FROM ${table} WHERE admin_id=?`).run(existing.id);
        }
        db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(existing.id);
        adminAudit(
          db,
          existing.id,
          command === 'disable'
            ? 'account_disabled'
            : command === 'role'
              ? 'role_changed_cli'
              : 'mfa_reset_cli',
          null,
          command === 'role' ? argument : '',
        );
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      console.log('Operación administrativa completada y sesiones revocadas.');
    } else {
      if (command === 'create' && existing)
        throw Error('Ya existe; usa reset para cambiar su contraseña.');
      if (command === 'reset' && !existing) throw Error('No existe; usa create.');
      const destination = privateDestination('ADMIN_CREDENTIALS_FILE');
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
        } else {
          db.prepare('INSERT INTO admin_accounts VALUES(?,?,?,0,?)').run(
            id,
            username,
            digest,
            Date.now(),
          );
          const role =
            argument ||
            (db.prepare('SELECT count(*) AS n FROM admin_accounts').get().n === 1
              ? 'owner'
              : 'analyst');
          db.prepare('INSERT INTO admin_permissions VALUES(?,?)').run(id, role);
        }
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
