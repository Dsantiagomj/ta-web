// Lo que hizo cada personaje de la cuenta (`GET /api/equipo`, src/lib/members/team-http.ts). El activo
// se lee del progreso del navegador; esto es para los demás. Lo usan team-island.ts y
// metalogros-progress.ts.

import { apiFetch } from '@/lib/site/api-fetch'

/** Misiones por petición: el máximo de `GET /api/equipo`. */
const CHUNK = 200

/** Lo que hizo cada personaje de las misiones dadas, o `null` si el servidor no lo da. */
export async function loadTeam(all: number[]): Promise<Map<string, Set<number>> | null> {
  const team = new Map<string, Set<number>>()
  for (let from = 0; from < all.length; from += CHUNK) {
    const q = all.slice(from, from + CHUNK).join(',')
    const { ok, data } = await apiFetch<{ profiles?: unknown }>(`/api/equipo?q=${q}`)
    if (!ok || !Array.isArray(data?.profiles)) return null
    for (const profile of data.profiles as ({ id?: unknown; done?: unknown } | null)[]) {
      if (typeof profile?.id !== 'string' || !Array.isArray(profile.done)) continue
      const set = team.get(profile.id) ?? new Set<number>()
      for (const id of profile.done) if (Number.isInteger(Number(id))) set.add(Number(id))
      team.set(profile.id, set)
    }
  }
  return team
}
