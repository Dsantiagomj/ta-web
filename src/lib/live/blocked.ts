import { sql, type SQL } from '@payloadcms/db-postgres/drizzle'
import type { PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

import { blockedByPanel } from '@/lib/comments/store'
import { memberBlock } from '@/lib/members/schema'

/**
 * Una cuenta bloqueada en el panel, entera o solo en los comentarios: no tiene avisos en vivo. Lo
 * preguntan /api/me, para no ofrecérselos, y la ruta, para no dárselos.
 */
export const blockedFromLive = (memberId: PgColumn): SQL<boolean> => {
  const account = sql`exists (select 1 from ${memberBlock} where ${memberBlock.memberId} = ${memberId})`
  // Anidadas: Drizzle quita el nombre de la tabla a las columnas sueltas de un `select` de una sola.
  return sql<boolean>`(${account} or ${blockedByPanel(memberId)})`
}
