// Lo que hizo cada personaje de la cuenta (`GET /api/equipo`, src/lib/members/team-http.ts). El activo
// se lee del progreso del navegador; esto es para los demás. Lo usan team-island.ts y
// metalogros-progress.ts.

import { emptyProgress, putEntry, type Progress } from '@/lib/checklists/progress/store'
import { fromEntries } from '@/lib/progress-sync/entries'
import { apiFetch } from '@/lib/site/api-fetch'

/** Misiones por petición: el máximo de `GET /api/equipo`. */
const CHUNK = 200

/**
 * Las misiones de cada personaje entre las dadas, también las que tiene a medias, o `null` si el
 * servidor no lo da. Sin su hora, que no hace falta: todas llevan la 0.
 */
export async function loadTeam(all: number[]): Promise<Map<string, Progress> | null> {
  const team = new Map<string, Progress>()
  for (let from = 0; from < all.length; from += CHUNK) {
    const q = all.slice(from, from + CHUNK).join(',')
    const { ok, data } = await apiFetch<{ profiles?: unknown }>(`/api/equipo?q=${q}`)
    if (!ok || !Array.isArray(data?.profiles)) return null
    for (const profile of data.profiles as ({
      id?: unknown
      done?: unknown
      kept?: unknown
    } | null)[]) {
      if (typeof profile?.id !== 'string' || !Array.isArray(profile.done)) continue
      const progress = team.get(profile.id) ?? emptyProgress()
      for (const id of profile.done) {
        if (Number.isInteger(Number(id)))
          putEntry(progress.quests, String(id), { o: 'done', at: 0 })
      }
      const kept = Object.entries((profile.kept ?? {}) as Record<string, unknown>)
      const { quests } = fromEntries(
        kept.map(([key, value]) => ({ kind: 'quest', key, at: 0, value })),
      )
      Object.assign(progress.quests, quests)
      team.set(profile.id, progress)
    }
  }
  return team
}
