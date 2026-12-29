/**
 * El dominio de los archivos de R2 (MEDIA_BASE_URL), sin barra al final, o vacío donde no lo hay
 * (local y pruebas). No importa storage.ts, para no llevar el SDK de S3 a quien solo pinta.
 */
export const mediaBaseUrl = (env: Record<string, string | undefined>): string =>
  env.MEDIA_BASE_URL?.trim().replace(/\/+$/, '') ?? ''
