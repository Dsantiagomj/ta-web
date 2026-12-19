// Las cuentas del grupo, sin DOM: quién hizo qué paso de esta checklist. El personaje activo
// cuenta con lo que tiene este navegador (así sigue al marcar); los demás, con lo que dijo
// `GET /api/grupos`.
import type { GroupMember } from './group-api'

export interface MemberView {
  member: GroupMember
  done: ReadonlySet<string>
  /** Pasos hechos. */
  count: number
  /** Su porcentaje, redondeado, sobre el total de pasos. */
  pct: number
  /** El primer paso que le falta (1, 2, …), o `null` si los hizo todos. */
  next: number | null
}

export function memberViews(
  members: GroupMember[],
  stepIds: string[],
  activeId: string,
  local: ReadonlySet<string>,
): MemberView[] {
  return members.map((member) => {
    const done = member.profile === activeId ? local : new Set(member.done)
    const count = stepIds.filter((id) => done.has(id)).length
    const next = stepIds.findIndex((id) => !done.has(id))
    return {
      member,
      done,
      count,
      pct: stepIds.length ? Math.round((count / stepIds.length) * 100) : 0,
      next: next < 0 ? null : next + 1,
    }
  })
}

/** Cuántas caras caben en una fila o en el botón antes del «+N». */
export const MAX_FACES = 4

/** Los pasos que ya hizo un personaje, en este navegador. */
export const localDone = (
  steps: Record<string, { done: boolean }>,
  stepIds: string[],
): ReadonlySet<string> => new Set(stepIds.filter((id) => steps[id]?.done === true))
