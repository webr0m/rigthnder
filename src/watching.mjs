// Onboarding presents one "watching" field: existing streamers and creators
// are merged without duplicates. Stored profiles keep their original fields.
const keyOf = (value) =>
  value
    .trim()
    .normalize('NFKC')
    .toLocaleLowerCase('es')
    .replace(/\s+/g, ' ');

export function mergedWatching(streamers = [], creators = []) {
  const seen = new Set();
  return [...streamers, ...creators].filter((value) => {
    const key = keyOf(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
