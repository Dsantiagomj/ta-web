// Mi equipo (PREM-9): qué misiones tienen hechas todos los personajes del miembro. Lo lee
// `GET /api/equipo` (team-http.ts); las marcas de otro personaje se escriben con el
// `POST /api/progress` de siempre, que ya comprueba `canWriteProfile`.
import { and, asc, desc, eq, inArray, or, sql } from '@payloadcms/db-postgres/drizzle'

import { joinAll } from '@/lib/checklists/progress/join'
import { isQuestId } from '@/lib/checklists/progress/legacy'
import { ownEntry, type QuestEntry } from '@/lib/checklists/progress/store'
import { fromEntries, type SyncEntry } from '@/lib/progress-sync/entries'

import { memberProfile, memberProgress } from './schema'
import type { Drizzle } from './viewer'

/** Cuántos ids de misión admite una petición. */
export const MAX_TEAM_IDS = 200
/** Largo de `q` que no se pasa ni con 200 ids de 20 cifras: más es abuso, no se recorre. */
const MAX_QUERY_LENGTH = MAX_TEAM_IDS * 21

/**
 * Los ids de `?q=a,b,c`, sin repetidos y en su orden; `null` si falta, hay uno que no es un id
 * de misión (la regla de las claves de misión del progreso) o no son de 1 a 200.
 */
export function parseTeamQuery(q: string | null): string[] | null {
  if (q === null || q.length > MAX_QUERY_LENGTH) return null
  const ids = new Set<string>()
  for (const id of q.split(',')) {
    if (!isQuestId(id)) return null
    ids.add(id)
  }
  return ids.size >= 1 && ids.size <= MAX_TEAM_IDS ? [...ids] : null
}

export type TeamProfile = {
  id: string
  done: string[]
  /** Las que no son solo «hecha»: a medias, o con la checklist que las marcó. Para deshacer. */
  kept?: Record<string, Omit<QuestEntry, 'at'>>
}

/**
 * Todos los personajes del miembro (el de por defecto primero, luego por alta, como /api/me),
 * cada uno con cuáles de `ids` tiene hechas: lo mismo que vería al jugar con él, con lo que cada
 * checklist guardó aparte ya junto (`joinAll`). Una sola consulta de progreso para todos.
 */
export async function readTeamProgress(
  db: Drizzle,
  memberId: string,
  ids: string[],
): Promise<TeamProfile[]> {
  const profiles = await db
    .select({ id: memberProfile.id })
    .from(memberProfile)
    .where(eq(memberProfile.memberId, memberId))
    .orderBy(desc(memberProfile.isDefault), asc(memberProfile.createdAt), asc(memberProfile.id))
  if (profiles.length === 0) return []

  const rows = await db
    .select({
      profileId: memberProgress.profileId,
      key: memberProgress.key,
      value: memberProgress.value,
      at: memberProgress.at,
      removed: memberProgress.removed,
    })
    .from(memberProgress)
    .where(
      and(
        inArray(
          memberProgress.profileId,
          profiles.map((profile) => profile.id),
        ),
        eq(memberProgress.kind, 'quest'),
        // Con las marcas de borrado: una quitada después de lo guardado aparte sigue quitada.
        // Lo que un personaje marcó sin Premium y aún no se juntó va con su checklist delante
        // («7:345», apart.ts).
        or(
          inArray(memberProgress.key, ids),
          inArray(sql`split_part(${memberProgress.key}, ':', 2)`, ids),
        ),
      ),
    )
    .orderBy(asc(memberProgress.key))

  const entries = new Map<string, SyncEntry[]>()
  for (const { profileId, ...row } of rows) {
    entries.set(profileId, [...(entries.get(profileId) ?? []), { kind: 'quest', ...row }])
  }
  return profiles.map(({ id }) => {
    const { quests } = joinAll(fromEntries(entries.get(id) ?? []))
    const done: string[] = []
    const kept: NonNullable<TeamProfile['kept']> = {}
    for (const quest of ids) {
      const entry = ownEntry(quests, quest)
      if (!entry) continue
      const { o, by } = entry
      if (o === 'done') done.push(quest)
      if (o !== 'done' || by) kept[quest] = { o, ...(by && { by }) }
    }
    return { id, done, ...(Object.keys(kept).length > 0 && { kept }) }
  })
}
