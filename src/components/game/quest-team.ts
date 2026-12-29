// Lo que el botón de «hecha» de una guía sabe de con quién se juega. La isla de Premium
// (quest-done-island.ts) pinta el botón, la marca junto al título, la barra del móvil y el mapa con
// el personaje activo; si se juega con todo el equipo, la del equipo (guide-who.ts) deja aquí qué
// pintar y qué hacer al pulsar. Así el botón sigue siendo uno, y de una sola isla.

import type { Character } from '@/lib/checklists/progress/character'

export interface QuestTeam {
  /** La hicieron todos. */
  done: boolean
  /** Lo que dice el botón, y su nombre completo para el lector de pantalla. */
  text: string
  label: string
  /** Lo que dice la marca junto al título. */
  tag: string
  /** A quién le falta o, si la hicieron todos, el equipo entero. */
  faces: Character[]
  toggle(): void
}

let team: QuestTeam | null = null
const listeners = new Set<() => void>()

/** El equipo con el que se juega; `null` si es solo el personaje activo. */
export const questTeam = () => team

export function setQuestTeam(next: QuestTeam | null): void {
  if (!next && !team) return
  team = next
  for (const listener of listeners) listener()
}

export function onQuestTeam(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
