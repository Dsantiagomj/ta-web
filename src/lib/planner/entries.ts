// Lo del planificador como entradas de /api/progress (tipo `planner`): una por Dofus elegido, por
// tarea de mazmorra hecha y por objeto que ya se tiene, cada una con la hora de su último cambio.
// Las reglas que comparten el navegador (client/saved.ts) y el servidor (members/progress.ts): qué
// claves valen y qué copia gana. Sin DOM ni base: lo importan los dos lados.

export const PLANNER_KIND = 'planner'

/** Una entrada tal como viaja. `value` es `true`, o `{ n }` en lo que se tiene. */
export interface PlannerEntry {
  kind: typeof PLANNER_KIND
  key: string
  at: number
  value?: unknown
  removed?: boolean
}

/**
 * Lo más largo que admite una clave. Una parada «Mazmorras juntas» lleva los ID de todas sus
 * misiones, así que pasa del tope de las demás claves del progreso.
 */
export const MAX_PLANNER_KEY = 1000

const KEY =
  /^(?:pick:[a-z0-9]+(?:-[a-z0-9]+)*|run:\d+(?:\+\d+)*@\d+|dungeon:\d+(?:-\d+)*|owned:\d+)$/

/** Si la clave es de las que el planificador escribe. */
export const isPlannerKey = (key: string): boolean => key.length <= MAX_PLANNER_KEY && KEY.test(key)

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0

/** El valor con solo lo suyo: `{ n }` en lo que se tiene y `true` en lo demás; `undefined` si no vale. */
export function plannerValue(key: string, value: unknown): true | { n: number } | undefined {
  if (!key.startsWith('owned:')) return value === undefined || value === true ? true : undefined
  if (typeof value !== 'object' || value === null) return undefined
  const { n, ...rest } = value as { n?: unknown }
  return isCount(n) && Object.keys(rest).length === 0 ? { n } : undefined
}

/** Cuántos dice un valor; 1 en lo que no lleva cantidad. */
export const plannerCount = (value: unknown): number =>
  typeof value === 'object' && value !== null && isCount((value as { n?: unknown }).n)
    ? (value as { n: number }).n
    : 1

type Slot = Pick<PlannerEntry, 'at' | 'value' | 'removed'>

/**
 * Si `incoming` gana a `stored`: la más reciente. A la misma hora, lo marcado gana a lo quitado y,
 * entre dos cantidades, la mayor: el orden en que llegan las copias no cambia el resultado.
 */
export function plannerWins(stored: Slot, incoming: Slot): boolean {
  if (incoming.at !== stored.at) return incoming.at > stored.at
  if (incoming.removed === true) return false
  if (stored.removed === true) return true
  return plannerCount(incoming.value) > plannerCount(stored.value)
}
