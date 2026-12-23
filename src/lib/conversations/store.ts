// Las condiciones en SQL que comparten las conversaciones del tablero (src/lib/board/) y de los
// intercambios (src/lib/trades/). Cada una dice quién es su gente y quién puede entrar; aquí está lo
// que no puede ser distinto: qué se ve con un bloqueo, qué está oculto y qué espera al panel.
import {
  and,
  eq,
  isNull,
  lt,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from '@payloadcms/db-postgres/drizzle'
import type { PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

import { blockedByPanel } from '@/lib/comments/store'
import { decodeCursor } from '@/lib/members/page-cursor'
import { memberMute } from '@/lib/members/schema'

/** Uno de los dos bloqueó al otro. Un bloqueo vale en el tablero y en los intercambios. */
export const mutedWith = (viewerId: string | PgColumn, other: PgColumn): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberMute} where (${memberMute.memberId} = ${viewerId} and ${memberMute.mutedId} = ${other}) or (${memberMute.memberId} = ${other} and ${memberMute.mutedId} = ${viewerId}))`

/** Que quien mira pueda ver a esa persona: sin un bloqueo entre las dos ni del panel a ella. */
export const reachable = (viewerId: string, other: PgColumn) =>
  and(sql`not ${blockedByPanel(other)}`, sql`not ${mutedWith(viewerId, other)}`)

/** Las columnas de algo que escribió un miembro y que el panel puede ocultar. */
type Written = { memberId: PgColumn; hiddenBy: PgColumn }

/** Que quien mira pueda ver algo escrito por un miembro, si está en su conversación. */
export const visibleTo = (viewerId: string, { hiddenBy, memberId }: Written) =>
  and(isNull(hiddenBy), reachable(viewerId, memberId))

/** Los anteriores a un cursor, con el orden de «el último primero»; sin cursor, todos. */
export function olderThan(cursor: string | null, row: { createdAt: PgColumn; id: PgColumn }) {
  const from = decodeCursor(cursor)
  return from
    ? or(lt(row.createdAt, from.at), and(eq(row.createdAt, from.at), lt(row.id, from.id)))
    : undefined
}

/**
 * Lo que se guarda al marcar como leída una conversación: nunca vuelve atrás ni pasa de ahora, así lo
 * que llegó entre leer y marcar sigue sin leer.
 */
export const readUntil = (lastReadAt: PgColumn, until: number, now: number) =>
  sql`greatest(${lastReadAt}, ${new Date(Math.min(until, now))}::timestamptz)`

/** Espera a que el panel lo mire: lo ocultaron los reportes, o tiene uno que nadie ha visto. */
export const awaitsPanel = (hiddenBy: PgColumn, unseenReport: SQLWrapper) =>
  sql`(${hiddenBy} is not distinct from 'reports' or ${unseenReport})`
