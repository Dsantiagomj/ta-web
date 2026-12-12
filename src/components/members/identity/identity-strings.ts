import type { AvatarFailure } from '@/lib/members/client/avatar-api'

const sinceFormat = new Intl.DateTimeFormat('es', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

// Textos de la tarjeta de la cuenta y de la imagen de la cuenta (S6, S8).
export const identityStrings = {
  cardLabel: 'Tu tarjeta',
  change: 'Cambiar tu imagen',
  imageHeading: 'Tu imagen',
  noteHead:
    'Ahora es la cabeza de tu personaje. Haz clic en ella para subir una tuya: PNG, JPG o WebP de hasta 2 MB.',
  noteUploaded: 'Es la imagen que subiste. Haz clic en ella para cambiarla.',
  noteOther: 'Haz clic en ella para subir una tuya: PNG, JPG o WebP de hasta 2 MB.',
  resetToCharacter: 'Volver a mi personaje',
  remove: 'Quitar la imagen',
  saving: 'Guardando la imagen…',
  saved: 'Imagen guardada.',
  removed: 'Imagen quitada.',
  since: (iso: string) => `En la Torre desde ${sinceFormat.format(new Date(iso))}`,
  errors: {
    unsupported_type: 'Ese archivo no es una imagen PNG, JPG o WebP.',
    too_large: 'La imagen pesa más de 2 MB. Prueba con una más pequeña.',
    invalid_image: 'No pudimos leer esa imagen. Prueba con otra.',
    rate_limited: 'Demasiados cambios seguidos. Espera unos minutos y vuelve a probar.',
    unauthorized: 'Tu sesión terminó. Entra otra vez para cambiar tu imagen.',
    generic: 'No se pudo guardar la imagen. Revisa tu conexión y vuelve a probar.',
  } satisfies Record<AvatarFailure, string>,
} as const
