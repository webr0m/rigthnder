import { isIP } from 'node:net';

const communityFields = [
  'photos',
  'region',
  'nationalities',
  'workMode',
  'streamers',
  'creators',
  'authors',
  'artists',
  'debate',
  'prompts',
  'partyStance',
  'party',
  'years',
  'current',
  'faith',
  'denomination',
  'children',
  'languages',
  'countries',
  'countryCount',
  'sensitiveConsent',
  'sensitiveConsentAt',
  'completed',
];
const pick = (value, fields) =>
  Object.fromEntries(
    fields.filter((key) => Object.hasOwn(value, key)).map((key) => [key, value[key]]),
  );

// Explicit allowlists: never serialize credentials, OAuth IDs, tokens or future DB columns.
export function administrativeProfile(user) {
  return {
    ...pick(user, [
      'id',
      'email',
      'name',
      'birthdate',
      'gender',
      'city',
      'occupation',
      'bio',
      'photo',
      'prompt',
      'answer',
      'intention',
      'consent_at',
      'created_at',
    ]),
    lookingFor: user.looking_for,
    values: JSON.parse(user.values_json || '[]'),
    interests: JSON.parse(user.interests_json || '[]'),
    community: pick(JSON.parse(user.community_json || '{}'), communityFields),
    preferences: pick(JSON.parse(user.settings_json || '{}'), [
      'appearance',
      'language',
      'messages',
      'dates',
      'news',
      'hideParty',
      'hideFaith',
      'paused',
    ]),
    emailVerified: !!user.email_verified_at,
    googleLinked: !!user.google_sub,
    passwordSet: !!user.password,
  };
}

export function recordRegistrationMetadata(db, req, userId, method, options = {}) {
  const user = db.prepare('SELECT * FROM users WHERE id=? AND demo=0 AND seed=0').get(userId);
  if (!user) return;
  // Country headers are spoofable unless the operator restricts the origin to Cloudflare.
  const trustCountry =
    options.trustCloudflareCountry ?? process.env.REGISTRATION_TRUST_CLOUDFLARE_COUNTRY === 'true';
  const header = req.get('CF-IPCountry') || '';
  const country =
    trustCountry && /^[A-Z]{2}$/.test(header) && !['XX', 'T1'].includes(header) ? header : null;
  db.prepare(`INSERT INTO registration_metadata VALUES(?,?,?,?,?,?,?,?)`).run(
    userId,
    Date.now(),
    isIP(req.ip || '') ? req.ip : '',
    (req.get('User-Agent') || '').slice(0, 512),
    country,
    country ? 'cloudflare-trusted-proxy' : 'unavailable',
    method,
    JSON.stringify(administrativeProfile(user)),
  );
}

export function registrationMetadata(db, userId) {
  const row = db
    .prepare('SELECT * FROM registration_metadata WHERE user_id=? AND captured_at>?')
    .get(userId, Date.now() - 90 * 86400_000);
  if (!row) return null;
  return {
    capturedAt: row.captured_at,
    ip: row.ip,
    userAgent: row.user_agent,
    country: row.country,
    countrySource: row.country_source,
    method: row.method,
    originalProfile: JSON.parse(row.profile_json),
  };
}
