const feminine = {
  Conservador: 'Conservadora',
  Libertario: 'Libertaria',
  'Liberal clásico': 'Liberal clásica',
  Indeciso: 'Indecisa',
  Católico: 'Católica',
  Ortodoxo: 'Ortodoxa',
};

export const CARD_TAG_LIMIT = 3;

// Presentation only: keep existing profile fields and privacy filtering intact.
export function communityCardContent(profile) {
  const c = profile.community || {};
  const label = (value) => (profile.gender === 'mujer' ? feminine[value] || value : value);
  const seen = new Set();
  const watching = [...(c.streamers || []), ...(c.creators || [])].filter((value) => {
    const key = value.trim().normalize('NFKC').toLocaleLowerCase('es').replace(/\s+/g, ' ');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    facts: [
      [
        'FE',
        c.faith === 'Sí'
          ? label(c.denomination) || 'Creyente'
          : c.faith === 'No'
            ? 'No creyente'
            : c.faith,
      ],
      ['HIJOS', { Sí: 'Quiere', 'Ya tengo': 'Tiene', No: 'No quiere' }[c.children] || c.children],
      ['SE DEFINE', label(c.current)],
    ],
    consumption: [
      ['VE', watching],
      ['LEE', c.authors || []],
      ['ESCUCHA', c.artists || []],
    ].filter(([, values]) => values.length),
  };
}
