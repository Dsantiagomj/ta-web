/**
 * La petición a /api/me que el script de los anuncios (src/lib/ads/ads.ts) empieza en el
 * <head>, para que el botón de cuenta de la cabecera (AccountSlot) la reutilice en vez de
 * repetirla. Da el cuerpo ya leído, o null si /api/me falla. Mínimo a propósito: AccountSlot
 * va en el trozo de JavaScript de todas las páginas.
 */
export const SHARED_ME_KEY = '__taMe'

/** La petición que ya empezó el <head>, una sola vez: después (un cambio de cuenta), null. */
export function takeSharedMe(): Promise<unknown> | null {
  const shared = window as unknown as Record<string, Promise<unknown> | undefined>
  const request = shared[SHARED_ME_KEY] ?? null
  delete shared[SHARED_ME_KEY]
  return request
}
