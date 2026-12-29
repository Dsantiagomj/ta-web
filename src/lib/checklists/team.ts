// El mapa del equipo de /checklists: lo que `GET /api/equipo/checklists` da de cada personaje
// (src/lib/members/team-checklists.ts) y lo que pinta la isla (components/checklists/team/).

/** Cuántos personajes salen a la vez: los del mapa y los que admite una petición. */
export const TEAM_SHOWN = 8

export const TEAM_CHECKLISTS_URL = '/api/equipo/checklists'

/** Por dónde va un personaje en una checklist empezada. */
export interface TeamRow {
  slug: string
  pct: number
  /** El primer paso sin marcar, desde 1, y su nombre; ninguno en una de almas o terminada. */
  n?: number
  name?: string
  /** Dónde cae ese paso en el mapamundi (step-place.ts). */
  at?: [x: number, y: number]
}

export interface TeamMember {
  id: string
  checklists: TeamRow[]
}
