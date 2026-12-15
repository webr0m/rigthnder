import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(bytes) {
  let bits = 0,
    value = 0,
    result = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      result += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return bits ? result + alphabet[(value << (5 - bits)) & 31] : result;
}
export function base32Decode(text) {
  if (!/^[A-Z2-7]{32}$/.test(text)) throw Error('Clave TOTP no válida.');
  let bits = 0,
    value = 0;
  const bytes = [];
  for (const character of text) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}
export function totpAt(secret, time, digits = 6) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const digest = createHmac('sha1', secret).update(counter).digest();
  const offset = digest.at(-1) & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, '0');
}
function matchingCounter(secret, code, time, previous = -1) {
  if (!/^\d{6}$/.test(code || '')) return null;
  const current = Math.floor(time / 30_000);
  let match = null;
  for (const counter of [current - 1, current, current + 1]) {
    if (counter < 0) continue;
    const valid = timingSafeEqual(Buffer.from(totpAt(secret, counter * 30_000)), Buffer.from(code));
    if (valid && counter > previous) match = counter;
  }
  return match;
}
const unavailable = () =>
  Object.assign(
    Error('El segundo factor no está disponible. Revisa ADMIN_MFA_KEY_FILE en el servidor.'),
    { status: 503 },
  );
const badCode = () =>
  Object.assign(Error('Código de autenticación no válido, caducado o ya utilizado.'), {
    status: 403,
  });
const recoveryHash = (id, code) => {
  const normalized = String(code || '')
    .replaceAll('-', '')
    .toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(normalized)) return null;
  return createHash('sha256')
    .update(id + ':' + normalized)
    .digest('hex');
};

// Encryption key lives outside SQLite/the repository. Missing or changed keys
// never turn MFA off or grant a password-only session to an enrolled account.
export function createAdminMfa(db, options = {}) {
  const now = options.now || Date.now;
  let key = null;
  try {
    if (options.key) {
      const candidate = Buffer.isBuffer(options.key)
        ? options.key
        : Buffer.from(options.key, 'base64');
      if (candidate.length === 32) key = candidate;
    } else {
      const filename = options.keyFile ?? process.env.ADMIN_MFA_KEY_FILE;
      if (filename) {
        const destination = resolve(filename);
        const inside = relative(resolve('.'), destination);
        if (!isAbsolute(inside) && inside !== '..' && !inside.startsWith('..' + sep))
          throw unavailable();
        const text = readFileSync(destination, 'utf8').trim();
        if (!/^[A-Za-z0-9+/]{43}=$/.test(text)) throw unavailable();
        const candidate = Buffer.from(text, 'base64');
        if (candidate.length === 32) key = candidate;
      }
    }
  } catch {
    key = null;
  }
  function seal(secret, adminId) {
    if (!key) throw unavailable();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from('onlyfachos-admin-totp:' + adminId));
    const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
  }
  function unseal(value, adminId) {
    if (!key) throw unavailable();
    try {
      const bytes = Buffer.from(value, 'base64');
      if (bytes.length !== 48) throw unavailable();
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
      decipher.setAAD(Buffer.from('onlyfachos-admin-totp:' + adminId));
      decipher.setAuthTag(bytes.subarray(12, 28));
      return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    } catch {
      throw unavailable();
    }
  }
  const active = (id) => db.prepare('SELECT * FROM admin_mfa WHERE admin_id=?').get(id);
  function status(id) {
    const row = active(id);
    let available = !!key;
    if (row && available) {
      try {
        unseal(row.secret_ciphertext, id);
      } catch {
        available = false;
      }
    }
    return {
      enabled: !!row,
      available,
      enabledAt: row?.enabled_at ?? null,
      recoveryCodesRemaining: db
        .prepare('SELECT count(*) AS n FROM admin_recovery_codes WHERE admin_id=?')
        .get(id).n,
    };
  }
  // Caller owns transactions for enable/consume/disable/regenerate so proof,
  // session revocation, credentials and audit are committed together.
  function start(id, username, sessionHash) {
    if (active(id))
      throw Object.assign(Error('El segundo factor ya está activado.'), { status: 409 });
    const secret = randomBytes(20);
    const encrypted = seal(secret, id);
    const expiresAt = now() + 10 * 60_000;
    db.prepare(
      `INSERT INTO admin_mfa_pending VALUES(?,?,?,?)
      ON CONFLICT(admin_id) DO UPDATE SET session_hash=excluded.session_hash,
      secret_ciphertext=excluded.secret_ciphertext,expires_at=excluded.expires_at`,
    ).run(id, sessionHash, encrypted, expiresAt);
    const encoded = base32Encode(secret);
    const query = new URLSearchParams({
      secret: encoded,
      issuer: 'OnlyFachos',
      algorithm: 'SHA1',
      digits: '6',
      period: '30',
    });
    return {
      secret: encoded,
      uri: `otpauth://totp/${encodeURIComponent('OnlyFachos:' + username)}?${query}`,
      expiresAt,
    };
  }
  function regenerate(id) {
    const codes = Array.from({ length: 8 }, () =>
      randomBytes(16).toString('hex').match(/.{4}/g).join('-'),
    );
    db.prepare('DELETE FROM admin_recovery_codes WHERE admin_id=?').run(id);
    const insert = db.prepare('INSERT INTO admin_recovery_codes VALUES(?,?,?)');
    for (const code of codes) insert.run(id, recoveryHash(id, code), now());
    return codes;
  }
  function enable(id, sessionHash, code) {
    if (active(id))
      throw Object.assign(Error('El segundo factor ya está activado.'), { status: 409 });
    const pending = db
      .prepare(
        `SELECT * FROM admin_mfa_pending
      WHERE admin_id=? AND session_hash=? AND expires_at>?`,
      )
      .get(id, sessionHash, now());
    if (!pending)
      throw Object.assign(
        Error('La preparación caducó o pertenece a otra sesión. Empieza de nuevo.'),
        { status: 409 },
      );
    const counter = matchingCounter(unseal(pending.secret_ciphertext, id), code, now());
    if (counter === null) throw badCode();
    db.prepare('INSERT INTO admin_mfa VALUES(?,?,?,?,?)').run(
      id,
      pending.secret_ciphertext,
      now(),
      counter,
      randomUUID(),
    );
    db.prepare('DELETE FROM admin_mfa_pending WHERE admin_id=?').run(id);
    return regenerate(id);
  }
  function consume(id, proof) {
    const row = active(id);
    if (!row) return null;
    // Also verify encryption health for recovery: an unreadable enrollment
    // requires operator repair, never an implicit MFA reset.
    const secret = unseal(row.secret_ciphertext, id);
    const counter = matchingCounter(secret, proof, now(), row.last_counter);
    if (counter !== null) {
      const updated = db
        .prepare(
          `UPDATE admin_mfa SET last_counter=?
        WHERE admin_id=? AND version=? AND last_counter<?`,
        )
        .run(counter, id, row.version, counter);
      if (!updated.changes) throw badCode();
      return 'totp';
    }
    const hash = recoveryHash(id, proof);
    if (
      hash &&
      db.prepare('DELETE FROM admin_recovery_codes WHERE admin_id=? AND code_hash=?').run(id, hash)
        .changes
    )
      return 'recovery';
    throw badCode();
  }
  function disable(id) {
    db.prepare('DELETE FROM admin_mfa_pending WHERE admin_id=?').run(id);
    db.prepare('DELETE FROM admin_recovery_codes WHERE admin_id=?').run(id);
    db.prepare('DELETE FROM admin_mfa WHERE admin_id=?').run(id);
  }
  return { status, active, start, enable, consume, disable, regenerate };
}
