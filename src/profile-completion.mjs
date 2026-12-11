export function profileCompletion(user) {
  const c = user.community || {};
  const photos = c.photos?.length ? c.photos : user.photo ? [user.photo] : [];
  const items = [
    [!!user.name, 'Completa tu nombre', 1],
    [!!user.bio, 'Escribe una bio para presentarte', 1],
    [photos.length >= 2, 'Agrega una segunda foto', 1],
    [photos.length >= 3, 'Agrega una foto más', 1],
    [!!user.city, 'Completa tu ciudad', 1],
    [!!user.occupation, 'Cuenta a qué te dedicas', 1],
    [!!(c.debate || c.prompts?.length), 'Agrega una pregunta para conocerte', 'extras'],
    [
      !!(c.artists?.length || c.authors?.length || c.streamers?.length || c.creators?.length),
      'Agrega tus referentes favoritos',
      2,
    ],
    [!!c.languages?.length, 'Agrega los idiomas que hablas', 'extras'],
    [!!user.intention, 'Completa lo básico de tu perfil', 1],
  ];
  const missing = items.find(([complete]) => !complete);
  return {
    percent: Math.round((100 * items.filter(([complete]) => complete).length) / items.length),
    next: missing ? { label: missing[1], section: missing[2] } : null,
  };
}

export function extrasProfileUpdate(
  user,
  { languages, countries, prompts, sensitiveConsent },
  countriesChanged,
) {
  return {
    ...user,
    values: user.values || [],
    interests: user.interests || [],
    intention: user.intention || 'Conocer personas',
    prompt: user.prompt || 'Mi primera cita ideal sería…',
    answer: user.answer || '',
    photo: undefined,
    community: {
      ...user.community,
      ...(prompts !== undefined ? { prompts } : {}),
      ...(sensitiveConsent !== undefined ? { sensitiveConsent } : {}),
      languages: languages.map(({ language, level }) => ({ language: language.trim(), level })),
      countries: countries.map((country) => country.trim()),
      // A historical counter may include trips not listed individually. Keep it
      // until the person explicitly edits the country list.
      countryCount: countriesChanged ? countries.length : user.community?.countryCount || 0,
    },
  };
}
