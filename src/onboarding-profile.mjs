import { birthdateError } from '../server/birthdate.mjs';

export function requiredProfileError(draft, community, terms, consent) {
  if (draft.name.trim().length < 2 || draft.name.trim().length > 40)
    return { field: 'name', message: 'Escribe un nombre de entre 2 y 40 caracteres.' };
  const message = birthdateError(draft.birthdate);
  if (message) return { field: 'birthdate', message };
  if (community.photos.length < 2)
    return { field: 'photos', message: 'Añade al menos dos fotos propias antes de continuar.' };
  if (!terms || !consent)
    return { field: 'consent', message: 'Confirma las condiciones del perfil para continuar.' };
  return null;
}

export function onboardingProfile(draft, community, terms, consent) {
  const c = {
    ...community,
    nationalities: community.nationalities.filter((value) => value.trim()),
    languages: community.languages.filter((value) => value.language.trim()),
  };
  if (!c.sensitiveConsent) {
    for (const key of ['streamers', 'creators', 'authors']) c[key] = [];
    for (const key of ['partyStance', 'party', 'years', 'current', 'faith', 'denomination'])
      c[key] = '';
  }
  return {
    ...draft,
    name: draft.name.trim(),
    community: c,
    terms,
    valuesConsent: consent,
  };
}
