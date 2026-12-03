// El modelo del editor de las misiones de un logro (QuestRoute): las filas de «Misiones» y
// las «Vías» como las lee splitPaths (src/lib/achievements/page.ts), y los cambios que Torre
// hace en ellas. Es puro: el componente lo lleva al formulario de Payload. No guarda nada
// nuevo: lo que se guarda son las mismas filas `quests` y `paths` de siempre.
import { achievementStrings } from './strings'

/** Una vía sola no divide nada y cuatro son el máximo de la colección. */
export const MIN_PATHS = 2
export const MAX_PATHS = 4

export interface RouteRow {
  /** El id de la fila en Payload: no cambia al subirla ni al cambiar sus misiones. */
  id: string
  /** El nombre que Torre da a la fila; vacío, la página usa el de la misión. */
  name: string
  /** Los ids de las misiones de DofusDB de la fila, en orden. */
  quests: number[]
  /**
   * Solo en un paso dividido a medias: una misión por vía, con null donde falta. No se
   * guarda (una fila guarda las misiones que tiene): vive en el editor mientras Torre
   * rellena el paso. Sin huecos pendientes no existe.
   */
  slots?: (number | null)[]
}

export interface RouteState {
  rows: RouteRow[]
  /** Los nombres de las vías, en orden; vacío si el logro no se divide. */
  paths: string[]
}

/** Lo que Payload guarda de una fila. */
export type StoredRow = Pick<RouteRow, 'id' | 'name' | 'quests'>

const filled = (slots: (number | null)[]): number[] =>
  slots.filter((slot): slot is number => slot !== null)

/** Como splitPaths: una fila se divide si tiene tantas misiones como vías (o huecos pendientes). */
export function isSplitRow(row: RouteRow, pathCount: number): boolean {
  if (pathCount < MIN_PATHS) return false
  return row.slots !== undefined || row.quests.length === pathCount
}

/** Una misión por vía de un paso dividido, con null en las vías sin misión. */
export function rowLanes(row: RouteRow, pathCount: number): (number | null)[] {
  return row.slots ?? (row.quests.length === pathCount ? row.quests : [])
}

/** Un paso con todos sus huecos llenos es una fila normal; con alguno vacío guarda los huecos. */
function settle(row: RouteRow, pathCount: number): RouteRow {
  const { slots, ...rest } = row
  if (!slots) return row
  const quests = filled(slots)
  if (pathCount < MIN_PATHS || quests.length === pathCount) return { ...rest, quests }
  return { ...rest, quests, slots }
}

/** Devuelve a las filas sus huecos pendientes mientras sigan valiendo para lo guardado. */
export function withSlots(rows: RouteRow[], slots: Record<string, (number | null)[]>): RouteRow[] {
  return rows.map((row) => {
    const own = slots[row.id]
    const same =
      own !== undefined &&
      filled(own).length === row.quests.length &&
      filled(own).every((id, index) => id === row.quests[index])
    return same ? { ...row, slots: own } : row
  })
}

/** Lo que se guarda: las filas sin sus huecos pendientes. */
export const storedRows = (current: RouteState): StoredRow[] =>
  current.rows.map(({ id, name, quests }) => ({ id, name, quests }))

// ---------------------------------------------------------------------------------------
// Lo que se ve

export type RouteItem = {
  /** Lugar en la lista, desde 1: las filas comunes y las divididas se numeran juntas. */
  step: number
  index: number
  /** single: una misión; alt: varias a elegir; split: una por vía; empty: sin misión. */
  kind: 'single' | 'alt' | 'split' | 'empty'
  /** common: antes de la división; split: reparto por vías; shared: después, en todas las vías. */
  phase: 'common' | 'split' | 'shared'
  questIds: number[]
  /** Solo en split: la misión de cada vía, null si falta. */
  lanes?: (number | null)[]
}

export interface RouteView {
  /** El índice de la primera fila dividida, o -1 si no hay división. */
  fork: number
  items: RouteItem[]
}

/** Lo que enseña el editor: lo mismo que reparte splitPaths en la página. */
export function viewRoute(current: RouteState): RouteView {
  const count = current.paths.length
  const fork = current.rows.findIndex((row) => isSplitRow(row, count))
  const items = current.rows.map((row, index): RouteItem => {
    const phase: RouteItem['phase'] =
      fork < 0 || index < fork ? 'common' : isSplitRow(row, count) ? 'split' : 'shared'
    const base = { step: index + 1, index, phase, questIds: row.quests }
    if (isSplitRow(row, count)) return { ...base, kind: 'split', lanes: rowLanes(row, count) }
    if (row.quests.length === 0) return { ...base, kind: 'empty' }
    return { ...base, kind: row.quests.length === 1 ? 'single' : 'alt' }
  })
  return { fork, items }
}

/** Dónde va una misión en su logro, para la tarjeta de arriba de su guía (S5). */
export interface QuestPlace {
  /** El paso, desde 1, como lo numera el editor del logro. */
  step: number
  /** La vía de la misión (desde 0), o null si es común a todas. */
  lane: number | null
  path: string | null
  /** Las misiones que hace quien sigue el camino de esta misión, en orden. */
  trail: number[]
  /** La misión es común y el logro se divide después: la fila acaba antes de la división. */
  splitsLater: boolean
}

/** Dónde cae una misión en el logro, con la misma lectura que viewRoute (y splitPaths). */
export function questPlace(current: RouteState, quest: number): QuestPlace | null {
  const { fork, items } = viewRoute(current)
  const own = items.find((item) => item.questIds.includes(quest))
  if (!own) return null
  // De cada paso, la misión de esta guía si está en él; si no, la primera.
  const pick = (item: RouteItem) =>
    item.questIds.includes(quest) ? quest : (item.questIds[0] ?? null)
  const along = (lane: number) =>
    items
      .map((item) => (item.kind === 'split' ? (item.lanes?.[lane] ?? null) : pick(item)))
      .filter((id): id is number => id !== null)

  if (own.kind === 'split') {
    const lane = own.lanes!.indexOf(quest)
    return {
      step: own.step,
      lane,
      path: current.paths[lane] ?? null,
      trail: along(lane),
      splitsLater: false,
    }
  }
  if (fork >= 0 && own.index < fork) {
    const trail = items
      .slice(0, fork)
      .map(pick)
      .filter((id): id is number => id !== null)
    return { step: own.step, lane: null, path: null, trail, splitsLater: true }
  }
  return { step: own.step, lane: null, path: null, trail: along(0), splitsLater: false }
}

/** Un logro como lo devuelve /api/achievement-pages con depth 0. */
export interface AchievementPageLite {
  id: number | string
  name?: string | null
  paths?: { name?: string | null }[] | null
  quests?: { id?: string | null; name?: string | null; quests?: unknown[] | null }[] | null
}

/** En qué logros va una misión y dónde, saltando los que no la tienen. */
export function questPlaces(
  pages: AchievementPageLite[],
  quest: number,
): { id: number | string; name: string; place: QuestPlace }[] {
  return pages.flatMap((page) => {
    const state: RouteState = {
      paths: (page.paths ?? []).map((path) => path.name ?? ''),
      rows: (page.quests ?? []).map((row, index) => ({
        id: row.id ?? String(index),
        name: row.name ?? '',
        quests: (row.quests ?? []).filter((id): id is number => typeof id === 'number'),
      })),
    }
    const place = questPlace(state, quest)
    return place ? [{ id: page.id, name: page.name ?? '', place }] : []
  })
}

// ---------------------------------------------------------------------------------------
// Estado de la guía de cada misión

export type GuideState = 'published' | 'draft' | 'none'

export interface QuestGuideDoc {
  id: number | string
  quest?: unknown
  _status?: string | null
}

/** La guía que vale por misión: la publicada si hay varias; sin guía, la misión no sale. */
export function guideStates(
  docs: QuestGuideDoc[],
): Map<number, { state: Exclude<GuideState, 'none'>; guideId: number | string }> {
  const states = new Map<number, { state: 'published' | 'draft'; guideId: number | string }>()
  for (const doc of docs) {
    const quest = questIdOf(doc.quest)
    if (quest === null) continue
    const state = doc._status === 'published' ? 'published' : 'draft'
    if (states.get(quest)?.state === 'published') continue
    states.set(quest, { state, guideId: doc.id })
  }
  return states
}

function questIdOf(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value)
  if (value && typeof value === 'object') {
    const inner = value as { id?: unknown; value?: unknown }
    return questIdOf(inner.value ?? inner.id)
  }
  return null
}

// ---------------------------------------------------------------------------------------
// «Así se verá»

export interface RouteSummary {
  /** Los pasos de todos, antes de la división (todos, sin vías). */
  common: number
  steps: number
  /** Los pasos de cada vía desde la división: una misión, o las alternativas de una fila. */
  paths: { name: string; steps: number[][] }[]
  /** Las misiones distintas del logro sin guía publicada. */
  withoutGuide: number
}

export function routeSummary(
  current: RouteState,
  guides: ReadonlyMap<number, { state: GuideState }>,
): RouteSummary {
  const { fork, items } = viewRoute(current)
  const after = fork < 0 ? [] : items.slice(fork)
  const paths =
    fork < 0
      ? []
      : current.paths.map((name, lane) => ({
          name,
          steps: after.flatMap((item) => {
            const ids = item.kind === 'split' ? filled([item.lanes![lane] ?? null]) : item.questIds
            return ids.length ? [ids] : []
          }),
        }))
  const all = new Set(current.rows.flatMap((row) => row.quests))
  return {
    common: fork < 0 ? current.rows.length : fork,
    steps: current.rows.length,
    paths,
    withoutGuide: [...all].filter((id) => guides.get(id)?.state !== 'published').length,
  }
}

// ---------------------------------------------------------------------------------------
// Cambios en las filas

const withRows = (current: RouteState, rows: RouteRow[]): RouteState => ({ ...current, rows })

const setRow = (current: RouteState, index: number, row: RouteRow): RouteState =>
  withRows(
    current,
    current.rows.map((old, at) => (at === index ? settle(row, current.paths.length) : old)),
  )

export function moveRow(current: RouteState, from: number, to: number): RouteState {
  if (from === to || !current.rows[from] || to < 0 || to >= current.rows.length) return current
  const rows = [...current.rows]
  rows.splice(to, 0, rows.splice(from, 1)[0]!)
  return withRows(current, rows)
}

export const removeRow = (current: RouteState, index: number): RouteState =>
  withRows(
    current,
    current.rows.filter((_, at) => at !== index),
  )

export const addQuestRow = (current: RouteState, id: string, quest: number): RouteState =>
  withRows(current, [...current.rows, { id, name: '', quests: [quest] }])

export const addAltRow = (current: RouteState, id: string, quests: number[]): RouteState =>
  withRows(current, [...current.rows, { id, name: '', quests }])

/** Un paso dividido nuevo: un hueco por vía, que Torre rellena con el selector. */
export function addSplitRow(current: RouteState, id: string): RouteState {
  if (current.paths.length < MIN_PATHS) return current
  const slots = current.paths.map(() => null)
  return withRows(current, [...current.rows, { id, name: '', quests: [], slots }])
}

export function addToRow(current: RouteState, index: number, quest: number): RouteState {
  const target = current.rows[index]
  if (!target) return current
  return setRow(current, index, { ...target, quests: [...target.quests, quest] })
}

export function setRowName(current: RouteState, index: number, name: string): RouteState {
  const target = current.rows[index]
  return target ? setRow(current, index, { ...target, name }) : current
}

/** Pone la misión de una vía en un paso dividido. */
export function fillSlot(
  current: RouteState,
  index: number,
  lane: number,
  quest: number,
): RouteState {
  const target = current.rows[index]
  const count = current.paths.length
  if (!target || !isSplitRow(target, count) || lane < 0 || lane >= count) return current
  const slots = [...rowLanes(target, count)]
  slots[lane] = quest
  return setRow(current, index, { ...target, slots, quests: filled(slots) })
}

/**
 * Quita una misión de su fila. En un paso dividido deja su hueco; en una fila sin vías,
 * si era la última, quita la fila.
 */
export function removeFromRow(current: RouteState, index: number, quest: number): RouteState {
  const target = current.rows[index]
  const count = current.paths.length
  if (!target) return current
  if (isSplitRow(target, count)) {
    const slots = rowLanes(target, count).map((id) => (id === quest ? null : id))
    return setRow(current, index, { ...target, slots, quests: filled(slots) })
  }
  const quests = target.quests.filter((id) => id !== quest)
  return quests.length === 0
    ? removeRow(current, index)
    : setRow(current, index, { ...target, quests })
}

/** ⇄: pasa la misión de cada vía a la siguiente (con dos vías, las intercambia). */
export function swapRow(current: RouteState, index: number): RouteState {
  const target = current.rows[index]
  const count = current.paths.length
  if (!target || !isSplitRow(target, count)) return current
  const [first, ...rest] = rowLanes(target, count)
  const slots = [...rest, first ?? null]
  return setRow(current, index, { ...target, slots, quests: filled(slots) })
}

// ---------------------------------------------------------------------------------------
// Cambios en las vías

/** Añade una vía y un hueco para ella en cada paso dividido. */
export function addPath(current: RouteState, name?: string): RouteState {
  const count = current.paths.length
  if (count >= MAX_PATHS) return current
  const rows = current.rows.map((row) =>
    isSplitRow(row, count) ? { ...row, slots: [...rowLanes(row, count), null] } : row,
  )
  return { rows, paths: [...current.paths, name ?? defaultPathName(count + 1)] }
}

/** Quita una vía y su misión de cada paso dividido; con dos vías no se quita ninguna. */
export function removePath(current: RouteState, lane: number): RouteState {
  const count = current.paths.length
  if (count <= MIN_PATHS || lane < 0 || lane >= count) return current
  const paths = current.paths.filter((_, at) => at !== lane)
  const rows = current.rows.map((row) => {
    if (!isSplitRow(row, count)) return row
    const slots = rowLanes(row, count).filter((_, at) => at !== lane)
    return settle({ ...row, slots, quests: filled(slots) }, paths.length)
  })
  return { rows, paths }
}

export const renamePath = (current: RouteState, lane: number, name: string): RouteState => ({
  ...current,
  paths: current.paths.map((old, at) => (at === lane ? name : old)),
})

/**
 * El interruptor «El logro se divide en vías». Apagado guarda los nombres aparte (`saved`)
 * para devolverlos al encenderlo; las misiones no se tocan, solo se pierden los huecos
 * pendientes.
 */
export function togglePaths(
  current: RouteState,
  on: boolean,
  saved: string[],
): { state: RouteState; saved: string[] } {
  if (on) {
    const paths = saved.length >= MIN_PATHS ? saved : [defaultPathName(1), defaultPathName(2)]
    return { state: { ...current, paths }, saved }
  }
  const rows = current.rows.map(({ slots, ...row }) =>
    slots ? { ...row, quests: filled(slots) } : row,
  )
  return { state: { rows, paths: [] }, saved: current.paths.length ? current.paths : saved }
}

const defaultPathName = (position: number) => achievementStrings.editor.defaultPath(position)

// ---------------------------------------------------------------------------------------
// El formulario de Payload

type FormField = { value?: unknown; rows?: { id?: unknown }[] }

/** Lee del estado del formulario de Payload las filas de misiones y las vías. */
export function readRouteFields(fields: Record<string, FormField | undefined>): RouteState {
  const questRows = fields.quests?.rows ?? []
  const rows = questRows.map((meta, index): RouteRow => {
    const own = fields[`quests.${index}.id`]?.value ?? meta.id
    const quests = fields[`quests.${index}.quests`]?.value
    const name = fields[`quests.${index}.name`]?.value
    return {
      id: String(own ?? index),
      name: typeof name === 'string' ? name : '',
      quests: (Array.isArray(quests) ? quests : []).flatMap((value) => questIdOf(value) ?? []),
    }
  })
  const pathRows = fields.paths?.rows ?? []
  const paths = pathRows.map((_, index) => {
    const name = fields[`paths.${index}.name`]?.value
    return typeof name === 'string' ? name : ''
  })
  return { rows, paths }
}

export type RowOp =
  | { op: 'remove'; index: number }
  | { op: 'move'; from: number; to: number }
  | { op: 'add'; index: number; row: StoredRow }
  | { op: 'set'; index: number; name?: string; quests?: number[] }

/**
 * Los pasos que llevan las filas guardadas a las nuevas con el menor cambio en el
 * formulario: quitar, mover (el id de la fila no cambia), añadir y, al final, cambiar el
 * nombre o las misiones de las que siguen.
 */
export function planRowChanges(prev: StoredRow[], next: StoredRow[]): RowOp[] {
  const ops: RowOp[] = []
  const work = prev.map((row) => row.id)
  const keep = new Set(next.map((row) => row.id))
  for (let index = work.length - 1; index >= 0; index--) {
    if (keep.has(work[index]!)) continue
    ops.push({ op: 'remove', index })
    work.splice(index, 1)
  }
  next.forEach((target, index) => {
    if (work[index] === target.id) return
    const from = work.indexOf(target.id)
    if (from >= 0) {
      ops.push({ op: 'move', from, to: index })
      work.splice(index, 0, ...work.splice(from, 1))
    } else {
      ops.push({ op: 'add', index, row: target })
      work.splice(index, 0, target.id)
    }
  })
  const before = new Map(prev.map((row) => [row.id, row]))
  next.forEach((target, index) => {
    const old = before.get(target.id)
    if (!old) return
    const name = old.name !== target.name ? target.name : undefined
    const sameQuests =
      old.quests.length === target.quests.length &&
      old.quests.every((id, at) => id === target.quests[at])
    if (name === undefined && sameQuests) return
    ops.push({
      op: 'set',
      index,
      ...(name !== undefined && { name }),
      ...(!sameQuests && { quests: target.quests }),
    })
  })
  return ops
}

export type PathOp =
  | { op: 'set'; index: number; name: string }
  | { op: 'add'; index: number; name: string }
  | { op: 'remove'; index: number }

/** Lo mismo para las vías: solo importan sus nombres, así que se renombran y se recortan por el final. */
export function planPathChanges(prev: string[], next: string[]): PathOp[] {
  const ops: PathOp[] = []
  const shared = Math.min(prev.length, next.length)
  for (let index = 0; index < shared; index++) {
    if (prev[index] !== next[index]) ops.push({ op: 'set', index, name: next[index]! })
  }
  for (let index = shared; index < next.length; index++) {
    ops.push({ op: 'add', index, name: next[index]! })
  }
  for (let index = prev.length - 1; index >= next.length; index--) {
    ops.push({ op: 'remove', index })
  }
  return ops
}
