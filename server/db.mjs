import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
export { ageOf } from './birthdate.mjs';
import { ageOf } from './birthdate.mjs';

export const VALUES = [
  'Libertad',
  'Familia',
  'Tradición',
  'Emprendimiento',
  'Responsabilidad',
  'Patria',
];
export const INTERESTS = [
  'Café',
  'Viajes',
  'Trekking',
  'Libros',
  'Música',
  'Deporte',
  'Cocina',
  'Perros',
  'Vino',
  'Arte',
];
export const DEMO_PROFILES = [
  {
    id: 'demo_lucia',
    name: 'Lucía',
    birthdate: '1999-04-12',
    gender: 'mujer',
    city: 'Santiago',
    occupation: 'Arquitecta & amante del café',
    photo: '/photos/lucia.jpg',
    bio: 'De las que creen en la libertad, los domingos en familia y que un buen café puede arreglar casi todo. Si me haces reír, ya tienes mi voto.',
    values: ['Libertad', 'Familia', 'Emprendimiento'],
    interests: ['Café', 'Viajes', 'Trekking', 'Perros'],
    prompt: 'Mi primera cita ideal sería…',
    answer: 'Un café sin prisa, una caminata y una conversación que nos haga olvidar el celular.',
    intention: 'Una relación',
    lookingFor: 'todos',
  },
  {
    id: 'demo_martin',
    name: 'Martín',
    birthdate: '1996-08-15',
    gender: 'hombre',
    city: 'Santiago',
    occupation: 'Emprendedor & cocinero de domingo',
    photo: '/photos/martin.jpg',
    bio: 'Construyendo mi propio camino. Me gustan los proyectos con propósito y las personas que dicen lo que piensan. Hago una pasta bastante buena.',
    values: ['Libertad', 'Emprendimiento', 'Responsabilidad'],
    interests: ['Cocina', 'Deporte', 'Viajes'],
    prompt: 'Una pequeña cosa que me hace feliz…',
    answer: 'Cocinar para alguien y que quiera repetir.',
    intention: 'Una relación',
    lookingFor: 'todos',
  },
  {
    id: 'demo_valentina',
    name: 'Valentina',
    birthdate: '1998-01-23',
    gender: 'mujer',
    city: 'Santiago',
    occupation: 'Diseñadora & exploradora',
    photo: '/photos/valentina.jpg',
    bio: 'Creo en las ideas propias, el esfuerzo y los planes que empiezan con “¿y si vamos?”. Tengo más libros que espacio para guardarlos.',
    values: ['Familia', 'Tradición', 'Libertad'],
    interests: ['Libros', 'Arte', 'Café'],
    prompt: 'Podría hablar durante horas de…',
    answer: 'Diseño, libros subrayados y ese próximo viaje que todavía no planeamos.',
    intention: 'Conocer personas',
    lookingFor: 'todos',
  },
  {
    id: 'demo_tomas',
    name: 'Tomás',
    birthdate: '1997-05-03',
    gender: 'hombre',
    city: 'Viña del Mar',
    occupation: 'Ingeniero & fan del mar',
    photo: '/photos/tomas.jpg',
    bio: 'De ideas claras y planes simples. Playa, una buena playlist y alguien con quien construir algo bonito.',
    values: ['Familia', 'Patria', 'Responsabilidad'],
    interests: ['Música', 'Deporte', 'Perros'],
    prompt: 'Mi plan de fin de semana…',
    answer: 'Escaparnos a la costa y ver dónde termina el camino.',
    intention: 'Una relación',
    lookingFor: 'todos',
  },
  {
    id: 'demo_antonella',
    name: 'Antonella',
    birthdate: '2000-09-18',
    gender: 'mujer',
    city: 'Santiago',
    occupation: 'Abogada & viajera curiosa',
    photo: '/photos/antonella.jpg',
    bio: 'Una buena conversación vale más que mil likes. Me gusta debatir con respeto y encontrar puntos en común.',
    values: ['Libertad', 'Tradición', 'Responsabilidad'],
    interests: ['Viajes', 'Vino', 'Libros'],
    prompt: 'Para conquistarme…',
    answer: 'Sé tú. Y si sabes dónde sirven el mejor café, mejor todavía.',
    intention: 'Ver qué pasa',
    lookingFor: 'todos',
  },
  {
    id: 'demo_nicolas',
    name: 'Nicolás',
    birthdate: '1995-11-09',
    gender: 'hombre',
    city: 'Concepción',
    occupation: 'Profesor & músico amateur',
    photo: '/photos/nicolas.jpg',
    bio: 'Familia primero, guitarra después. Me entusiasma aprender algo nuevo cada día y compartirlo con alguien.',
    values: ['Familia', 'Tradición', 'Patria'],
    interests: ['Música', 'Cocina', 'Trekking'],
    prompt: 'Mi talento poco útil…',
    answer: 'Reconocer una canción con las primeras tres notas.',
    intention: 'Una relación',
    lookingFor: 'todos',
  },
];

export function openDatabase(filename = process.env.DATABASE_PATH || './data/rigthnder.sqlite') {
  if (filename !== ':memory:')
    mkdirSync(dirname(resolve(filename)), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  if (filename !== ':memory:' && process.platform !== 'win32') {
    for (const path of [filename, filename + '-wal', filename + '-shm'])
      if (existsSync(path)) chmodSync(path, 0o600);
  }
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE, password TEXT, google_sub TEXT UNIQUE,
      name TEXT NOT NULL, birthdate TEXT NOT NULL, gender TEXT NOT NULL,
      city TEXT NOT NULL, occupation TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '',
      photo TEXT NOT NULL DEFAULT '', values_json TEXT NOT NULL DEFAULT '[]', interests_json TEXT NOT NULL DEFAULT '[]',
      prompt TEXT NOT NULL DEFAULT 'Mi primera cita ideal sería…', answer TEXT NOT NULL DEFAULT '',
      intention TEXT NOT NULL DEFAULT 'Una relación', looking_for TEXT NOT NULL DEFAULT 'todos',
      demo INTEGER NOT NULL DEFAULT 0, seed INTEGER NOT NULL DEFAULT 0,
      consent_at TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS affiliates (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS affiliate_registrations (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      affiliate_id TEXT NOT NULL REFERENCES affiliates(user_id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      CHECK(user_id <> affiliate_id)
    );
    CREATE INDEX IF NOT EXISTS affiliate_registrations_owner ON affiliate_registrations(affiliate_id);
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      credential_hash TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS push_devices (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK(kind IN ('web','android')), destination TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL DEFAULT '', auth TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS push_devices_user ON push_devices(user_id);
    CREATE TABLE IF NOT EXISTS push_delivery_status (
      device_id TEXT PRIMARY KEY REFERENCES push_devices(id) ON DELETE CASCADE,
      accepted_at INTEGER, failed_at INTEGER, error_code TEXT NOT NULL DEFAULT '',
      test_id TEXT NOT NULL DEFAULT '', test_at INTEGER, received_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS push_outbox (
      id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK(kind IN ('messages','dates')), attempts INTEGER NOT NULL DEFAULT 0,
      available_at INTEGER NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS password_resets_user ON password_resets(user_id);
    CREATE TABLE IF NOT EXISTS password_reset_requests (
      email_hash TEXT PRIMARY KEY, window_start INTEGER NOT NULL, last_sent_at INTEGER NOT NULL, count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS swipes (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL CHECK(action IN ('like','pass','super')),
      created_at INTEGER NOT NULL, PRIMARY KEY(user_id,target_id), CHECK(user_id != target_id)
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY, user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL, UNIQUE(user_a,user_b), CHECK(user_a < user_b)
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS blocks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id,target_id)
    );
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL, created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
    );
    CREATE INDEX IF NOT EXISTS messages_match_time ON messages(match_id,created_at);
    CREATE TABLE IF NOT EXISTS profile_references (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      qualities_json TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      text_status TEXT NOT NULL DEFAULT 'none' CHECK(text_status IN ('none','pending','approved','rejected')),
      anonymous INTEGER NOT NULL DEFAULT 0 CHECK(anonymous IN (0,1)),
      hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1)),
      created_at INTEGER NOT NULL, deleted_at INTEGER,
      UNIQUE(author_id,target_id), CHECK(author_id != target_id)
    );
    CREATE INDEX IF NOT EXISTS profile_references_target ON profile_references(target_id,created_at);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS oauth_states (state_hash TEXT PRIMARY KEY, native INTEGER NOT NULL, challenge TEXT, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_pending (ticket_hash TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_handoffs (code_hash TEXT PRIMARY KEY, payload TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_link_tickets (ticket_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, session_hash TEXT NOT NULL, native INTEGER NOT NULL, challenge TEXT, expires_at INTEGER NOT NULL);
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS security_secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS registration_limits (
      key_hash TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS registration_limits_expiry ON registration_limits(expires_at);
    CREATE TABLE IF NOT EXISTS registration_challenges (
      ticket_hash TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, email_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL, used_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS registration_challenges_expiry ON registration_challenges(expires_at);
    CREATE TABLE IF NOT EXISTS registration_tokens (
      token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS registration_tokens_expiry ON registration_tokens(expires_at);
    CREATE TABLE IF NOT EXISTS photo_moderation_cache (
      photo_hash TEXT NOT NULL, policy TEXT NOT NULL, verdict TEXT NOT NULL,
      expires_at INTEGER NOT NULL, PRIMARY KEY(photo_hash,policy)
    );
    CREATE INDEX IF NOT EXISTS photo_moderation_expiry ON photo_moderation_cache(expires_at);
  `);
  // Migración aditiva: conserva cuentas, conversaciones y mensajes de la versión anterior.
  let verificationGateAdded = false;
  for (const [table, column, definition] of [
    ['users', 'community_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['users', 'last_seen', 'INTEGER NOT NULL DEFAULT 0'],
    ['messages', 'kind', "TEXT NOT NULL DEFAULT 'text'"],
    ['users', 'settings_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['users', 'moderation_role', "TEXT NOT NULL DEFAULT 'user'"],
    ['users', 'moderation_status', "TEXT NOT NULL DEFAULT 'active'"],
    ['users', 'moderation_until', 'INTEGER'],
    ['users', 'moderation_note', "TEXT NOT NULL DEFAULT ''"],
    ['users', 'email_verified_at', 'INTEGER'],
    ['users', 'email_verification_required', 'INTEGER NOT NULL DEFAULT 0'],
    ['users', 'photo_review_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['reports', 'details', "TEXT NOT NULL DEFAULT ''"],
    ['oauth_states', 'remember_me', 'INTEGER NOT NULL DEFAULT 1'],
    ['oauth_states', 'link_user_id', 'TEXT'],
    ['oauth_states', 'link_session_hash', 'TEXT'],
  ]) {
    if (
      !db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .some((c) => c.name === column)
    ) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      if (table === 'users' && column === 'email_verification_required')
        verificationGateAdded = true;
    }
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_verifications (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, consumed_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS email_verifications_user ON email_verifications(user_id);
    CREATE INDEX IF NOT EXISTS email_verifications_expiry ON email_verifications(expires_at);
    CREATE TABLE IF NOT EXISTS email_verification_requests (
      email_hash TEXT PRIMARY KEY, window_start INTEGER NOT NULL, last_sent_at INTEGER NOT NULL, count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS date_invitations (
      id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined')),
      day TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_pending_date ON date_invitations(conversation_id) WHERE status='pending';
    CREATE TABLE IF NOT EXISTS conversation_signals (
      conversation_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(conversation_id,sender_id)
    );
    CREATE TABLE IF NOT EXISTS message_reactions (
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reaction TEXT NOT NULL, PRIMARY KEY(message_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS conversation_reads (
      conversation_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      read_at INTEGER NOT NULL, PRIMARY KEY(conversation_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS conversation_archives (
      conversation_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      archived INTEGER NOT NULL CHECK(archived IN (0,1)),
      incoming_count INTEGER NOT NULL CHECK(incoming_count>=0),
      updated_at INTEGER NOT NULL,
      PRIMARY KEY(conversation_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS profile_visits (
      target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      viewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL, PRIMARY KEY(target_id,viewer_id,day)
    );
    CREATE TABLE IF NOT EXISTS date_proposals (
      id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL, place TEXT NOT NULL, timezone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','superseded')),
      created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_pending_proposal ON date_proposals(conversation_id) WHERE status='pending';
    CREATE TABLE IF NOT EXISTS moderation_audit (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT NOT NULL,
      target_user_id TEXT NOT NULL,
      report_id TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      from_status TEXT NOT NULL DEFAULT '',
      to_status TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS users_suspension_expiry ON users(moderation_status,moderation_until);
    CREATE INDEX IF NOT EXISTS reports_status_created ON reports(status,created_at);
    CREATE INDEX IF NOT EXISTS moderation_audit_target_time ON moderation_audit(target_user_id,created_at);
    CREATE INDEX IF NOT EXISTS moderation_audit_created ON moderation_audit(created_at);
    CREATE TABLE IF NOT EXISTS beta_feedback (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL
    );
  `);
  if (verificationGateAdded)
    db.exec(`UPDATE users SET email_verification_required=1
      WHERE EXISTS (SELECT 1 FROM email_verifications v WHERE v.user_id=users.id)`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_accounts (
      id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1)), created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES admin_accounts(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL, last_used_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_sessions_expiry ON admin_sessions(expires_at);
    CREATE TABLE IF NOT EXISTS admin_permissions (
      admin_id TEXT PRIMARY KEY REFERENCES admin_accounts(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('owner','support','analyst'))
    );
    CREATE TABLE IF NOT EXISTS admin_security_migrations (name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS admin_mfa (
      admin_id TEXT PRIMARY KEY REFERENCES admin_accounts(id) ON DELETE CASCADE,
      secret_ciphertext TEXT NOT NULL, enabled_at INTEGER NOT NULL,
      last_counter INTEGER NOT NULL DEFAULT -1, version TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_session_factors (
      token_hash TEXT PRIMARY KEY REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
      factor_version TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_mfa_pending (
      admin_id TEXT PRIMARY KEY REFERENCES admin_accounts(id) ON DELETE CASCADE,
      session_hash TEXT NOT NULL REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
      secret_ciphertext TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_mfa_pending_expiry ON admin_mfa_pending(expires_at);
    CREATE TABLE IF NOT EXISTS admin_recovery_codes (
      admin_id TEXT NOT NULL REFERENCES admin_accounts(id) ON DELETE CASCADE,
      code_hash TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(admin_id,code_hash)
    );
    CREATE TABLE IF NOT EXISTS admin_login_attempts (
      key_hash TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_audit (
      id TEXT PRIMARY KEY, admin_id TEXT REFERENCES admin_accounts(id) ON DELETE SET NULL,
      action TEXT NOT NULL, target_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS admin_audit_created ON admin_audit(created_at);
    CREATE TABLE IF NOT EXISTS app_presence (
      session_hash TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      heartbeat_at INTEGER NOT NULL, visible INTEGER NOT NULL CHECK(visible IN (0,1)),
      platform TEXT NOT NULL, screen TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS app_presence_time ON app_presence(visible,heartbeat_at);
    CREATE TABLE IF NOT EXISTS app_activity_daily (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL,
      first_at INTEGER NOT NULL, last_at INTEGER NOT NULL,
      PRIMARY KEY(user_id,day)
    );
    CREATE INDEX IF NOT EXISTS app_activity_day ON app_activity_daily(day,user_id);
    CREATE TABLE IF NOT EXISTS registration_metadata (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      captured_at INTEGER NOT NULL, ip TEXT NOT NULL, user_agent TEXT NOT NULL,
      country TEXT, country_source TEXT NOT NULL, method TEXT NOT NULL,
      profile_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS registration_metadata_time ON registration_metadata(captured_at);
    CREATE INDEX IF NOT EXISTS registration_metadata_ip_time ON registration_metadata(ip,captured_at);
    CREATE INDEX IF NOT EXISTS users_admin_created ON users(demo,seed,created_at);
    CREATE INDEX IF NOT EXISTS messages_sender ON messages(sender_id,created_at);
    CREATE INDEX IF NOT EXISTS matches_user_b ON matches(user_b,created_at);
    CREATE TABLE IF NOT EXISTS message_send_attempts (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS message_send_attempts_user_time ON message_send_attempts(user_id,created_at);
    CREATE INDEX IF NOT EXISTS message_send_attempts_time ON message_send_attempts(created_at);
    CREATE TABLE IF NOT EXISTS report_evidence (
      report_id TEXT PRIMARY KEY REFERENCES reports(id) ON DELETE CASCADE,
      conversation_id TEXT NOT NULL, captured_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
      total_messages INTEGER NOT NULL, messages_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS report_evidence_expiry ON report_evidence(expires_at);
    CREATE TABLE IF NOT EXISTS conversation_requests (
      conversation_id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined')),
      introduction_sent INTEGER NOT NULL DEFAULT 0 CHECK(introduction_sent IN (0,1)),
      created_at INTEGER NOT NULL, responded_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS conversation_requests_sender ON conversation_requests(sender_id,status);
    CREATE TABLE IF NOT EXISTS declined_contacts (
      user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      declined_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL, PRIMARY KEY(user_a,user_b)
    );
    CREATE TABLE IF NOT EXISTS contact_request_attempts (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS contact_request_attempts_user_time ON contact_request_attempts(user_id,created_at);
    CREATE INDEX IF NOT EXISTS contact_request_attempts_time ON contact_request_attempts(created_at);
    CREATE TABLE IF NOT EXISTS profile_photo_reviews (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      photo_hash TEXT NOT NULL, policy TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','processing','approved','rejected','review')),
      hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1)),
      attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at INTEGER NOT NULL,
      lease_token TEXT, lease_until INTEGER, created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL, checked_at INTEGER, version TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('automatic','manual')), last_error TEXT NOT NULL DEFAULT '',
      UNIQUE(user_id,photo_hash)
    );
    CREATE INDEX IF NOT EXISTS profile_photo_reviews_due ON profile_photo_reviews(status,next_attempt_at,lease_until);
    CREATE INDEX IF NOT EXISTS profile_photo_reviews_user ON profile_photo_reviews(user_id,status);
    CREATE TABLE IF NOT EXISTS photo_review_worker (
      id TEXT PRIMARY KEY CHECK(id='primary'), lease_token TEXT, lease_until INTEGER NOT NULL,
      next_run_at INTEGER NOT NULL, failures INTEGER NOT NULL,
      last_health_at INTEGER, last_health_code TEXT NOT NULL
    );
  `);
  // Preserve privileges of pre-existing web administrators once. Accounts added
  // after this migration have no privileged fallback, including after a restart.
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare("SELECT 1 FROM admin_security_migrations WHERE name='roles-v1'").get()) {
      db.prepare("INSERT OR IGNORE INTO admin_permissions SELECT id,'owner' FROM admin_accounts").run();
      db.prepare("INSERT INTO admin_security_migrations VALUES('roles-v1')").run();
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  const insert = db.prepare(`INSERT OR IGNORE INTO users
    (id,name,birthdate,gender,city,occupation,photo,bio,values_json,interests_json,prompt,answer,intention,looking_for,demo,seed,consent_at,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?)`);
  for (const p of DEMO_PROFILES)
    insert.run(
      p.id,
      p.name,
      p.birthdate,
      p.gender,
      p.city,
      p.occupation,
      p.photo,
      p.bio,
      JSON.stringify(p.values),
      JSON.stringify(p.interests),
      p.prompt,
      p.answer,
      p.intention,
      p.lookingFor,
      new Date().toISOString(),
      new Date().toISOString(),
    );
  const sampleDetails = [
    [
      'Libertaria',
      ['Mises TV', 'La Cofradía'],
      ['Thomas Sowell', 'Axel Kaiser'],
      'Sí',
      'Ortodoxa',
      'Sí',
      'Simpatizo',
      'PNL',
      14,
    ],
    [
      'Liberal clásico',
      ['Agricultura'],
      ['Hayek', 'Mises'],
      'En búsqueda',
      '',
      'Algún día',
      'Ninguno',
      '',
      6,
    ],
    [
      'Conservadora',
      ['La Cofrarneta'],
      ['Chesterton', 'C. S. Lewis'],
      'Sí',
      'Católica',
      'Sí',
      'Simpatizo',
      'Republicanos',
      11,
    ],
    [
      'Libertario',
      ['Ingobernables'],
      ['Hayek', 'Ayn Rand'],
      'No',
      '',
      'Algún día',
      'Ninguno',
      '',
      9,
    ],
    [
      'Liberal clásica',
      ['Mises TV'],
      ['Thomas Sowell', 'Hayek'],
      'No',
      '',
      'No',
      'Simpatizo',
      'Evópoli',
      8,
    ],
    ['Conservador', ['La Cofradía'], ['Chesterton'], 'Sí', 'Católica', 'Sí', 'Ninguno', '', 4],
  ];
  DEMO_PROFILES.forEach((p, i) => {
    const [
      current,
      streamers,
      authors,
      faith,
      denomination,
      children,
      partyStance,
      party,
      countryCount,
    ] = sampleDetails[i];
    db.prepare("UPDATE users SET community_json=? WHERE id=? AND community_json='{}'").run(
      JSON.stringify({
        photos: [p.photo, '/photos/coast.jpg', '/photos/cafe.jpg'],
        region: p.city === 'Santiago' ? 'Metropolitana' : p.city,
        nationalities: ['Chilena'],
        workMode: 'Trabajo',
        current,
        streamers,
        creators: [],
        authors,
        faith,
        denomination,
        children,
        partyStance,
        party,
        countryCount,
        years: '1 a 5 años',
        languages: [
          { language: 'Español', level: 'Nativo' },
          { language: 'Inglés', level: 'Avanzado' },
        ],
        countries: ['Argentina', 'España'],
        sensitiveConsent: true,
        completed: true,
      }),
      p.id,
    );
  });
  return db;
}

export const DEFAULT_SETTINGS = {
  appearance: 'auto',
  language: 'es',
  messages: true,
  dates: true,
  news: false,
  hideParty: false,
  hideFaith: false,
  paused: false,
};
export function settingsOf(user) {
  return { ...DEFAULT_SETTINGS, ...JSON.parse(user.settings_json || '{}') };
}
export function ownProfile(user) {
  const review = JSON.parse(user.photo_review_json || '{}');
  return {
    ...publicProfile(user, true),
    settings: settingsOf(user),
    googleLinked: !!user.google_sub,
    passwordSet: !!user.password,
    emailVerified: !!user.email_verified_at,
    photoReview: {
      pending: review.pending || 0, review: review.review || 0, rejected: review.rejected || 0,
    },
  };
}
export function publicProfile(user, own = false) {
  const community = JSON.parse(user.community_json || '{}');
  const review = JSON.parse(user.photo_review_json || '{}');
  let photo = user.photo;
  if (own !== true) {
    if (Array.isArray(community.photos))
      community.photos = community.photos.filter((_image, index) => !review.hiddenIndices?.includes(index));
    if (review.primaryHidden) photo = community.photos?.[0] || '';
  }
  const settings = settingsOf(user);
  if (own !== true && settings.hideParty) {
    community.party = '';
    community.partyStance = '';
  }
  if (own !== true && settings.hideFaith) {
    community.faith = '';
    community.denomination = '';
  }
  return {
    id: user.id,
    name: user.name,
    age: ageOf(user.birthdate),
    gender: user.gender,
    city: user.city,
    occupation: user.occupation,
    bio: user.bio,
    photo,
    values: JSON.parse(user.values_json),
    interests: JSON.parse(user.interests_json),
    prompt: user.prompt,
    answer: user.answer,
    intention: user.intention,
    lookingFor: user.looking_for,
    demo: !!user.demo,
    community,
    online: !!user.seed || Date.now() - user.last_seen < 180_000,
  };
}
