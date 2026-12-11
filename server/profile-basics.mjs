import { z } from 'zod';
import {
  INTRODUCTION_MAX_LENGTH,
  INTRODUCTION_REQUIRED,
  INTRODUCTION_TOO_LONG,
} from './profile-introduction.mjs';

// An omitted value stays unknown; never infer a person's sex or location.
export const optionalGender = z.enum(['mujer', 'hombre', '']).default('');
export const optionalCity = z.string().trim().max(60).default('');
export const registrationBio = z
  .string({ error: INTRODUCTION_REQUIRED })
  .trim()
  .min(1, INTRODUCTION_REQUIRED)
  .max(INTRODUCTION_MAX_LENGTH, INTRODUCTION_TOO_LONG);

export function requireMinimalPhotos(profile, ctx) {
  // Older installed clients may still send the original full registration
  // without a community object. The new minimal flow must include its photos.
  if (!profile.community && (!profile.gender || !profile.city))
    ctx.addIssue({
      code: 'custom',
      path: ['community', 'photos'],
      message: 'Añade al menos dos fotos propias antes de continuar.',
    });
}
