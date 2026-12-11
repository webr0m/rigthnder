export const INTRODUCTION_MAX_LENGTH = 200;
export const INTRODUCTION_REQUIRED = 'Responde «¿Qué te hace diferente?» para crear tu cuenta.';
export const INTRODUCTION_TOO_LONG =
  'La respuesta a «¿Qué te hace diferente?» admite hasta 200 caracteres.';

export function profileIntroductionError(value) {
  if (typeof value !== 'string' || !value.trim()) return INTRODUCTION_REQUIRED;
  if (value.trim().length > INTRODUCTION_MAX_LENGTH) return INTRODUCTION_TOO_LONG;
  return '';
}
