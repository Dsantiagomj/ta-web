// La limpieza periódica de lo viejo, para las rutas de miembros: las conversaciones, el tablero, los
// intercambios y las sesiones.
import { captureException } from '@sentry/nextjs'

import type { Drizzle } from './viewer'

const SWEEP_EVERY_MS = 60 * 60_000

/**
 * La limpieza de lo viejo va con el uso, como mucho una vez por hora y proceso: así lo que toca
 * borrar se borra aunque nadie publique, sin un servicio aparte. Si falla, no estropea la petición.
 */
export function sweeper<Extra extends unknown[] = []>(
  operation: string,
  sweep: (db: Drizzle, now: number, ...extra: Extra) => Promise<unknown>,
): (db: Drizzle, now: number, ...extra: Extra) => Promise<void> {
  let next = 0
  return async (db, now, ...extra) => {
    if (now < next) return
    next = now + SWEEP_EVERY_MS
    try {
      await sweep(db, now, ...extra)
    } catch (error) {
      captureException(error, { tags: { operation } })
    }
  }
}
