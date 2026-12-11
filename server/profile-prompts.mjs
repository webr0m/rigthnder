export const PROMPT_LIMITS = Object.freeze({ count: 3, answer: 150 });

const based = [
  ['cuando_derecha', '¿Cuándo te volviste de derecha?'],
  ['debate_me', 'Hablemos de…'],
  ['opinion_impopular', 'Mi opinión más impopular'],
  ['libro_regalo', 'El libro que le regalaría a un zurdo'],
  ['streaming_fav', '¿Qué streaming o youtuber no te pierdes?'],
  ['cambio_canal', 'El político que me hace cambiar de canal'],
  ['primera_medida', 'Mi primera medida si llego a La Moneda'],
  ['impuesto', 'El impuesto que eliminaría mañana'],
  ['personaje_historia', 'Mi personaje favorito de la historia de Chile'],
  ['asado_familiar', 'La discusión que siempre gano en el asado familiar'],
  ['yo_15', 'Lo que le diría a mi yo de 15 años sobre política'],
  ['red_flag', 'Mi red flag política en una cita'],
];
const personal = [
  ['domingo_ideal', 'Mi domingo ideal'],
  ['no_negocio', 'No negocio esto en una relación'],
  ['primera_cita', 'Mi primera cita perfecta'],
  ['caes_bien', 'Me vas a caer bien si…'],
  ['cancion_asado', 'La canción que pongo en el asado'],
  ['tradicion', 'Una tradición que quiero heredarle a mis hijos'],
  ['me_rio', 'Me río sin falla con…'],
  ['rincon_chile', 'Mi rincón favorito de Chile'],
  ['green_flag', 'Mi green flag en alguien'],
  ['viaje_pendiente', 'El viaje que tengo pendiente'],
  ['plato_casa', 'El plato de mi casa que te conquistaría'],
  ['fuera_politica', 'Cuando no estoy hablando de política, estoy…'],
];
export const PROFILE_PROMPTS = Object.freeze(
  based.flatMap(([code, text], i) => [
    Object.freeze({ code, text, category: 'basada' }),
    Object.freeze({ code: personal[i][0], text: personal[i][1], category: 'conocerte' }),
  ]),
);
export const promptByCode = (code) => PROFILE_PROMPTS.find((p) => p.code === code);

export function communityWithConsent(input, stored) {
  if (
    input &&
    stored.sensitiveConsent &&
    input.sensitiveConsent === false &&
    Array.isArray(input.prompts)
  )
    return {
      ...input,
      prompts: input.prompts.filter((p) => promptByCode(p.code)?.category !== 'basada'),
    };
  return input;
}

// Old clients can update their profile without sending the newly added field.
// Revoking sensitive-data consent also removes political prompts.
export function preserveProfilePrompts(community, stored) {
  if (community.prompts === undefined && stored.prompts !== undefined) {
    community.prompts = community.sensitiveConsent
      ? stored.prompts
      : stored.prompts.filter((p) => promptByCode(p.code)?.category !== 'basada');
  }
  return community;
}
