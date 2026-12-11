import { z } from 'zod';

// An omitted value stays unknown; never infer a person's sex or location.
export const optionalGender = z.enum(['mujer', 'hombre', '']).default('');
export const optionalCity = z.string().trim().max(60).default('');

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
