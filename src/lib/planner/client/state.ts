// Lo que el Planificador guarda por personaje y lo que cambia en una visita. Aparte de logic.ts,
// sin sus textos, porque también lo leen el arranque y el cierre de la sesión (progress-sync).

export const PLANNER_KEY = 'ta-web:planner'

/** La clave del navegador: una por personaje, o la suelta si la cuenta no tiene personajes. */
export const plannerKey = (characterId?: string | null) =>
  characterId ? `${PLANNER_KEY}:${characterId}` : PLANNER_KEY

/**
 * Lo que el navegador guarda: los Dofus elegidos (slugs), las mazmorras ya hechas y cuántas
 * unidades de cada objeto de la lista de compras ya tiene el personaje (por ID de Payload).
 */
export type PlannerState = {
  picks: string[]
  runs: string[]
  owned: Record<string, number>
  /** Las mazmorras de «Antes de empezar» ya hechas, por la clave de su entrada. */
  dungeons: string[]
}

export const emptyState = (): PlannerState => ({ picks: [], runs: [], owned: {}, dungeons: [] })

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

/** Solo los enteros positivos valen como «tengo N»; lo demás se descarta. */
function counts(value: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return out
  for (const [id, n] of Object.entries(value)) {
    if (typeof n === 'number' && Number.isSafeInteger(n) && n > 0) out[id] = n
  }
  return out
}

/** Lee lo guardado; lo que no tenga forma vale como vacío y lo guardado sin `owned` ni `dungeons` sigue valiendo. */
export function parseState(text: string | null): PlannerState {
  try {
    const raw: unknown = JSON.parse(text ?? 'null')
    if (typeof raw !== 'object' || raw === null) return emptyState()
    const { picks, runs, owned, dungeons } = raw as Record<string, unknown>
    return {
      picks: strings(picks),
      runs: strings(runs),
      owned: counts(owned),
      dungeons: strings(dungeons),
    }
  } catch {
    return emptyState()
  }
}

// ---------- lo cambiado antes de conocer al personaje ----------

/** Cómo estaba algo al tocarlo por primera vez en la visita y cómo queda ahora. */
type Change<T> = { from: T | null; to: T }

/** Lo que el miembro cambió en esta visita, por campo de `PlannerState` y clave. */
export type VisitChanges = {
  picks: Map<string, Change<boolean>>
  runs: Map<string, Change<boolean>>
  dungeons: Map<string, Change<boolean>>
  owned: Map<string, Change<number>>
}

const LISTS = ['picks', 'runs', 'dungeons'] as const

export const noChanges = (): VisitChanges => ({
  picks: new Map(),
  runs: new Map(),
  dungeons: new Map(),
  owned: new Map(),
})

/** Apunta un cambio; el que deja las cosas como estaban al empezar deja de contar. */
function note<T>(changes: Map<string, Change<T>>, key: string, from: T, to: T): void {
  const known = changes.get(key)
  const first = known ? known.from : from
  if (first === to) changes.delete(key)
  else changes.set(key, { from: first, to })
}

/** Apunta en `changes` lo que va de `before` a `after`. */
export function noteChanges(changes: VisitChanges, before: PlannerState, after: PlannerState) {
  for (const field of LISTS) {
    for (const key of new Set([...before[field], ...after[field]])) {
      const was = before[field].includes(key)
      const is = after[field].includes(key)
      if (was !== is) note(changes[field], key, was, is)
    }
  }
  for (const id of new Set([...Object.keys(before.owned), ...Object.keys(after.owned)])) {
    const was = before.owned[id] ?? 0
    const is = after.owned[id] ?? 0
    if (was !== is) note(changes.owned, id, was, is)
  }
}

/**
 * El Dofus de `?dofus=`, elegido al llegar y no por un clic: se apunta sin un «antes», así que
 * quitarlo cuenta como cambio aunque el personaje ya lo tuviera elegido.
 */
export function noteArrival(changes: VisitChanges, slug: string): void {
  changes.picks.set(slug, { from: null, to: true })
}

/** Lo guardado con esos cambios encima; lo que no se tocó queda como estaba. */
export function applyChanges(state: PlannerState, changes: VisitChanges): PlannerState {
  const next = { ...state, owned: { ...state.owned } }
  for (const field of LISTS) {
    for (const [key, { to }] of changes[field]) {
      if (next[field].includes(key) === to) continue
      next[field] = to ? [...next[field], key] : next[field].filter((item) => item !== key)
    }
  }
  for (const [id, { to }] of changes.owned) {
    if (to > 0) next.owned[id] = to
    else delete next.owned[id]
  }
  return next
}
