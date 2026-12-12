// La lista de la beta que se edita en el panel (colección «Testers de la beta»,
// src/collections/BetaTesters.ts). El servidor la consulta en cada entrada, registro, sesión y
// correo (beta.ts, social.ts, auth.ts), así que la guarda 30 segundos en memoria; guardar o
// borrar en el panel la invalida en este proceso (con varias instancias, las demás tardan hasta
// esos 30 segundos). Si la base falla, la lista se lee vacía:
// solo pasan los de `MEMBERS_BETA_EMAILS` (falla cerrada), y la siguiente consulta lo reintenta.
import { sql } from '@payloadcms/db-postgres'

import { betaAllows, membersMode, normalize } from './flags'

type Env = Record<string, string | undefined>

/** Los correos de la lista del panel, sin espacios ni mayúsculas. */
export type BetaTesters = () => Promise<readonly string[]>

const TTL_MS = 30_000
/**
 * Tras un cambio, nada se guarda durante este rato: la colección avisa dentro de la transacción
 * de Payload, antes de confirmarla, y una lectura en ese hueco vería la lista vieja.
 */
const SETTLE_MS = 5_000

// Compartido entre las instancias de Better Auth del proceso (y entre recargas en desarrollo):
// lo sube la colección al guardar o borrar, y cada caché lo compara con el suyo.
const shared = globalThis as unknown as {
  __taBetaTestersEpoch?: number
  __taBetaTestersChangedAt?: number
}

/** Lo llama la colección tras cada cambio: las consultas de los próximos segundos van a la base. */
export function invalidateBetaTesters(): void {
  shared.__taBetaTestersEpoch = (shared.__taBetaTestersEpoch ?? 0) + 1
  shared.__taBetaTestersChangedAt = Date.now()
}

export function betaTestersFrom(read: () => Promise<readonly string[]>): BetaTesters {
  let cached: { emails: readonly string[]; at: number; epoch: number } | undefined
  return async () => {
    const epoch = shared.__taBetaTestersEpoch ?? 0
    if (cached && cached.epoch === epoch && Date.now() - cached.at < TTL_MS) return cached.emails
    try {
      const emails = [...new Set((await read()).map(normalize).filter(Boolean))]
      const settled = Date.now() - (shared.__taBetaTestersChangedAt ?? -Infinity) >= SETTLE_MS
      cached = settled ? { emails, at: Date.now(), epoch } : undefined
      return emails
    } catch (error) {
      // Sin el correo de nadie: solo el fallo.
      console.error('No se pudo leer la lista de la beta del panel', error)
      cached = undefined
      return []
    }
  }
}

type Executor = { execute: (query: ReturnType<typeof sql>) => Promise<{ rows: unknown[] }> }

/** La lista del panel leída de la tabla `beta_testers` con el Drizzle de Payload. */
export function betaTestersFromDb(db: Executor): BetaTesters {
  return betaTestersFrom(async () => {
    const { rows } = await db.execute(sql`SELECT email FROM beta_testers`)
    return rows.map((row) => String((row as { email: unknown }).email))
  })
}

/** Sin lista del panel: solo cuenta `MEMBERS_BETA_EMAILS`. */
export const NO_PANEL_TESTERS: BetaTesters = async () => []

/**
 * `betaAllows` con la lista del panel. Fuera del modo beta no toca la base: con las cuentas
 * abiertas o apagadas no hay nada que filtrar.
 */
export async function betaAllowsWith(
  env: Env,
  email: string,
  testers: BetaTesters,
): Promise<boolean> {
  if (membersMode(env) !== 'beta') return true
  return betaAllows(env, email, await testers())
}
