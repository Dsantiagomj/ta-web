// Lo del planificador de un personaje tal como se guarda en el navegador (`ta-web:planner:<id>`):
// las listas de siempre más la hora del último cambio de cada cosa (`at`) y lo que el servidor aún
// no tiene (`unsent`). Lo que está en `at` y no en las listas es algo que se quitó: con su hora, una
// copia más antigua no lo vuelve a marcar. Sin DOM ni red (los pone sync.ts).
import { jsonText } from '@/lib/browser-storage/storage'

import {
  isPlannerKey,
  PLANNER_KIND,
  plannerCount,
  plannerValue,
  plannerWins,
  type PlannerEntry,
} from '../entries'
import { applyChanges, parseState, type PlannerState, type VisitChanges } from './state'

/**
 * La hora de lo guardado antes de tener horas, la misma en todos los navegadores: lo de dos se
 * junta entero y cualquier cambio de después le gana.
 */
export const BEFORE_TIMES = Date.UTC(2026, 11, 23)

export type PlannerSaved = {
  state: PlannerState
  /** Cuándo cambió cada clave de entrada por última vez, también lo que se quitó. */
  at: Record<string, number>
  /** Las claves de entrada que el servidor aún no ha recibido. */
  unsent: string[]
}

type Value = true | { n: number }

/** Las entradas marcadas de un estado, por clave. */
function liveEntries(state: PlannerState): Map<string, Value> {
  const out = new Map<string, Value>()
  for (const slug of state.picks) out.set(`pick:${slug}`, true)
  for (const id of state.runs) out.set(`run:${id}`, true)
  for (const key of state.dungeons) out.set(`dungeon:${key}`, true)
  for (const [id, n] of Object.entries(state.owned)) out.set(`owned:${id}`, { n })
  return out
}

const LIST_OF = { pick: 'picks', run: 'runs', dungeon: 'dungeons' } as const

/** El estado con esa entrada marcada, o sin ella si no hay valor. */
function withEntry(state: PlannerState, key: string, value: Value | undefined): PlannerState {
  const colon = key.indexOf(':')
  const type = key.slice(0, colon)
  const rest = key.slice(colon + 1)
  if (type === 'owned') {
    const owned = { ...state.owned }
    if (value === undefined) delete owned[rest]
    else owned[rest] = plannerCount(value)
    return { ...state, owned }
  }
  const field = LIST_OF[type as keyof typeof LIST_OF]
  const others = state[field].filter((item) => item !== rest)
  if (value === undefined) return { ...state, [field]: others }
  return state[field].includes(rest) ? state : { ...state, [field]: [...others, rest] }
}

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

/**
 * Lee lo guardado. Lo que no tiene hora es de una versión de la web de antes de guardarlo en la
 * cuenta: queda con la de `BEFORE_TIMES` y sin enviar.
 */
export function parseSaved(text: string | null): PlannerSaved {
  const state = parseState(text)
  // Ilegible: `state` ya es el vacío.
  const raw = jsonText((value) => (value ?? {}) as { at?: unknown; unsent?: unknown })(text)
  const at: Record<string, number> = {}
  if (typeof raw.at === 'object' && raw.at !== null) {
    for (const [key, time] of Object.entries(raw.at)) {
      if (isPlannerKey(key) && isTime(time)) at[key] = time
    }
  }
  const unsent = new Set(
    (Array.isArray(raw.unsent) ? raw.unsent : []).filter((key: string) => Object.hasOwn(at, key)),
  )
  for (const key of liveEntries(state).keys()) {
    if (Object.hasOwn(at, key) || !isPlannerKey(key)) continue
    at[key] = BEFORE_TIMES
    unsent.add(key)
  }
  return { state, at, unsent: [...unsent] }
}

/** Lo que se escribe: las listas van arriba, como siempre, y una versión anterior las lee igual. */
export const savedText = ({ state, at, unsent }: PlannerSaved): string =>
  JSON.stringify({ ...state, at, unsent })

/** Lo guardado con unos cambios del miembro encima, con su hora y por enviar. */
export function withChanges(saved: PlannerSaved, changes: VisitChanges, now: number): PlannerSaved {
  const state = applyChanges(saved.state, changes)
  const before = liveEntries(saved.state)
  const after = liveEntries(state)
  const at = { ...saved.at }
  const unsent = new Set(saved.unsent)
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const was = before.get(key)
    const is = after.get(key)
    if (was && is && plannerCount(was) === plannerCount(is)) continue
    if (!isPlannerKey(key)) continue
    // Siempre después de lo que había, aunque el reloj de otro aparato fuera adelantado.
    at[key] = Math.max(now, (at[key] ?? 0) + 1)
    unsent.add(key)
  }
  return { state, at, unsent: [...unsent] }
}

/** Una entrada del servidor con la forma que se entiende, o `null`. */
function readEntry(raw: unknown): PlannerEntry | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { kind, key, at, value, removed } = raw as Record<string, unknown>
  if (kind !== PLANNER_KIND || typeof key !== 'string' || !isPlannerKey(key) || !isTime(at)) {
    return null
  }
  if (removed === true) return { kind, key, at, removed }
  const live = plannerValue(key, value)
  return live === undefined ? null : { kind, key, at, value: live }
}

/** Lo guardado junto con lo del servidor: de cada cosa, lo más reciente. El mismo objeto si nada cambia. */
export function mergeSaved(saved: PlannerSaved, incoming: readonly unknown[]): PlannerSaved {
  let { state } = saved
  const at = { ...saved.at }
  const unsent = new Set(saved.unsent)
  const live = liveEntries(state)
  let changed = false
  // Por hora: los Dofus elegidos en otro aparato quedan en el orden en que se eligieron.
  const entries = incoming.flatMap((raw) => readEntry(raw) ?? []).sort((a, b) => a.at - b.at)
  for (const entry of entries) {
    const { key } = entry
    if (Object.hasOwn(at, key)) {
      const value = live.get(key)
      const mine = { at: at[key]!, ...(value ? { value } : { removed: true }) }
      if (!plannerWins(mine, entry)) continue
    }
    changed = true
    at[key] = entry.at
    unsent.delete(key)
    state = withEntry(state, key, entry.removed ? undefined : (entry.value as Value))
  }
  return changed ? { state, at, unsent: [...unsent] } : saved
}

/** Lo que falta por enviar, como entradas de /api/progress. */
export function unsentEntries({ state, at, unsent }: PlannerSaved): PlannerEntry[] {
  const live = liveEntries(state)
  return unsent.map((key) => {
    const value = live.get(key)
    return { kind: PLANNER_KIND, key, at: at[key]!, ...(value ? { value } : { removed: true }) }
  })
}

/**
 * Lo guardado sin lo que el servidor ya recibió. Lo que cambió mientras se enviaba sigue pendiente.
 * `now` es la hora del servidor: él tampoco guarda una posterior, así que con el reloj de este
 * aparato adelantado lo enviado no le gana a lo que se cambie después en otro.
 */
export function settle(
  saved: PlannerSaved,
  sent: readonly PlannerEntry[],
  now: number,
): PlannerSaved {
  const at = { ...saved.at }
  const done = new Set<string>()
  for (const entry of sent) {
    if (at[entry.key] !== entry.at) continue
    done.add(entry.key)
    at[entry.key] = Math.min(entry.at, now)
  }
  return { ...saved, at, unsent: saved.unsent.filter((key) => !done.has(key)) }
}
