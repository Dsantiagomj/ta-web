// El motor del progreso de una checklist: qué está hecho, qué se puede deshacer, qué pasa al
// marcar un paso o una misión y el porcentaje. Funciones puras sobre el progreso guardado
// (./store.ts) y la estructura que recibe la isla (ChecklistIslandData): cada cambio devuelve
// un progreso nuevo. Sin React ni DOM; lo prueba tests/unit.
//
// Una misión sale hecha, en este orden:
// 1. hecha en este paso: se puede deshacer;
// 2. hecha en otro paso: «Hecha en el paso N»;
// 3. la pide terminada otra misión hecha: «La pide “Y”»;
// 4. hecha en otra checklist (y aquí no): «Hecha en la checklist del Dofus X», aunque su paso
//    esté marcado;
// 5. el paso está marcado: hecha, y se puede deshacer.
// Lo apuntado con el id antiguo de la checklist («nebuloso») es de esta misma checklist.
// Marcar el paso de un «detente aquí» deja su misión en el objetivo de la parada; la termina el
// paso que lo cierra. Una madre cuya hija para en el paso espera en el objetivo donde empieza
// la hija (PARENT de silvestre-checklist).
import type { ChecklistIslandData } from '../page'
import { markQuest } from './quest-done'
import { forget, ownedParts, PREREQUISITE_PART, type Progress, type QuestEntry } from './store'

type Kind = 'mandatory' | 'optional' | 'take'

interface StepModel {
  id: string
  /** `stop`: el objetivo donde el paso la deja a medias; `later`: la termina un paso posterior. */
  quests: { id: number; kind: Kind; stop?: number; later?: true }[]
  w: number
  shares: number[]
}

export interface ChecklistModel {
  id: number
  /** Su id en silvestre-checklist («nebuloso»): lo apuntado con él también es de esta checklist. */
  legacyId: string | null
  steps: StepModel[]
  index: Map<string, number>
  /** Paso con «aquí se resuelve» → los pasos que cierra. */
  closes: Map<string, string[]>
  /** Los pasos que cierra otro. */
  closed: Set<string>
  /** Paso → las misiones opcionales que termina (sin llevarlas como obligatorias). */
  optionalDoneBy: Map<string, number[]>
  /** Fila genérica (su clave, en negativo) → las misiones que valen. */
  anyOf: Map<number, number[]>
  /** Al revés que `anyOf`: misión → la clave de la fila genérica que la lleva. */
  memberOf: Map<number, number>
  /** Misión → las que, terminadas todas, la terminan sola (COMPLETED_BY). */
  completedBy: Map<number, number[]>
  objectives: Record<number, number>
  prereqs: Record<number, number[]>
  /** Al revés que `prereqs`: misión → las que la piden terminada. */
  requiredBy: Map<number, number[]>
  parents: Record<number, [number, number[]][]>
  names: Record<string, string>
  /** Las claves de los prerrequisitos de la checklist. */
  prerequisites: string[]
  total: number
}

export type QuestLock =
  | { step: number }
  | { need: number }
  /** La terminó sola el juego al terminar esta (la última de las suyas). */
  | { alone: number }
  /** Una fila genérica hecha con esta de sus misiones, en otra parte. */
  | { any: number }

export interface QuestState {
  done: boolean
  /** Por qué no se puede deshacer aquí. */
  lock?: QuestLock
  /** Hecha en otra checklist: su nombre, o null si no se conoce. Se puede deshacer aquí. */
  elsewhere?: string | null
  /** A medias: el objetivo por el que va. */
  at?: number
  /** Una madre a medias: las hijas sin terminar que espera. */
  wait?: number[]
}

export function checklistModel(data: ChecklistIslandData): ChecklistModel {
  const steps = data.steps.map(([id, , quests], index): StepModel => {
    const [w, shares] = data.weights[index] ?? [1, []]
    return {
      id,
      quests: quests.map(([quest, kind, stop, later]) => ({
        id: quest,
        kind,
        ...(stop != null && { stop }),
        ...(later === 1 && { later: true as const }),
      })),
      w,
      shares,
    }
  })
  const requiredBy = new Map<number, number[]>()
  for (const [quest, needs] of Object.entries(data.prereqs)) {
    for (const need of needs) {
      const list = requiredBy.get(need) ?? []
      list.push(Number(quest))
      requiredBy.set(need, list)
    }
  }
  return {
    id: data.checklistId,
    legacyId: data.legacy?.prefix?.replace(/:$/, '') || null,
    steps,
    index: new Map(steps.map((step, index) => [step.id, index])),
    closes: new Map(data.closes),
    closed: new Set(data.closes.flatMap(([, closed]) => closed)),
    optionalDoneBy: new Map(data.optionalDoneBy ?? []),
    anyOf: new Map(data.anyOf ?? []),
    memberOf: new Map(
      (data.anyOf ?? []).flatMap(([key, members]) => members.map((id) => [id, key] as const)),
    ),
    completedBy: new Map(data.completedBy ?? []),
    objectives: data.objectives,
    prereqs: data.prereqs,
    requiredBy,
    parents: data.parents,
    names: data.checklists,
    prerequisites: data.prerequisites ?? [],
    total: steps.reduce((sum, step) => sum + step.w, 0),
  }
}

/** Si lo guardado da la misión por terminada: «done» o pasada de su último objetivo. */
export const finishedEntry = (m: ChecklistModel, id: number, entry?: QuestEntry) =>
  Boolean(entry) &&
  (entry!.o === 'done' || ((m.objectives[id] ?? 0) > 0 && entry!.o >= m.objectives[id]))

/** Si lo apuntado con `c` es de esta checklist: su ID o su id antiguo. */
export const isSelf = (m: ChecklistModel, c: number | string) => c === m.id || c === m.legacyId

/**
 * Un objetivo donde se queda una misión a medias (una parada, una madre que espera): nunca su
 * último, que la daría por terminada. Una parada después del último objetivo se queda en él.
 */
const parked = (m: ChecklistModel, id: number, at: number) => {
  const total = m.objectives[id] ?? 0
  return total > 0 ? Math.min(at, total - 1) : at
}

/** La misión hecha que pide terminada a `id`, o null: hecha de verdad o terminada sola. */
export function impliedBy(p: Progress, m: ChecklistModel, id: number): number | null {
  for (const other of m.requiredBy.get(id) ?? []) {
    if (finishedEntry(m, other, p.quests[other]) || aloneBy(p, m, other) !== null) return other
  }
  return null
}

/**
 * La misión con la que el juego terminó sola a `id` (la última de las que la terminan, todas
 * terminadas), o null (completedBy de silvestre-checklist). No se guarda: deshacer una de las
 * suyas la deja como estaba.
 */
export function aloneBy(
  p: Progress,
  m: ChecklistModel,
  id: number,
  seen: Set<number> = new Set(),
): number | null {
  const by = m.completedBy.get(id)
  if (!by?.length || seen.has(id)) return null
  seen.add(id)
  // Cuándo se terminó cada una de las suyas, o null si no lo está. Una fila genérica marcada
  // cuenta como su misión (la de «Recolección…» del Hielos, por su primera misión).
  const when = by.map((other): number | null => {
    const row = m.memberOf.get(other)
    const entry = [p.quests[other], row === undefined ? undefined : p.quests[row]].find(
      (candidate, at) => finishedEntry(m, at === 0 ? other : row!, candidate),
    )
    if (entry) return entry.at
    if (aloneBy(p, m, other, seen) !== null) return 0
    const need = m.requiredBy.get(other)?.find((x) => finishedEntry(m, x, p.quests[x]))
    return need === undefined ? null : (p.quests[need]?.at ?? 0)
  })
  seen.delete(id)
  if (when.some((at) => at === null)) return null
  // La que la terminó: la última que se terminó (en empate, la última de la lista).
  let last = 0
  when.forEach((at, index) => {
    if ((at ?? 0) >= (when[last] ?? 0)) last = index
  })
  return by[last]
}

/**
 * La misión de una fila genérica que está hecha (aquí o en otra parte, porque otra la pide o
 * porque el juego la terminó sola), o null.
 */
export function anyBy(p: Progress, m: ChecklistModel, id: number): number | null {
  for (const other of m.anyOf.get(id) ?? []) {
    if (
      finishedEntry(m, other, p.quests[other]) ||
      impliedBy(p, m, other) !== null ||
      aloneBy(p, m, other) !== null
    ) {
      return other
    }
  }
  return null
}

/**
 * Terminada por cualquier camino: aquí, en otro paso, en otra checklist, porque otra la pide,
 * porque el juego la terminó sola o, si es una fila genérica, con cualquiera de sus misiones.
 */
export const questFinished = (p: Progress, m: ChecklistModel, id: number) =>
  finishedEntry(m, id, p.quests[id]) ||
  impliedBy(p, m, id) !== null ||
  aloneBy(p, m, id) !== null ||
  anyBy(p, m, id) !== null

export const stepDone = (p: Progress, m: ChecklistModel, index: number) =>
  p.steps[m.steps[index]?.id]?.done === true

export const stepsDone = (p: Progress, m: ChecklistModel) =>
  m.steps.filter((_, index) => stepDone(p, m, index)).length

/** El primer paso sin marcar, o -1. */
export const nextPending = (p: Progress, m: ChecklistModel) =>
  m.steps.findIndex((_, index) => !stepDone(p, m, index))

const mandatory = (step: StepModel) => step.quests.filter((quest) => quest.kind === 'mandatory')

/**
 * Lo que el paso deja a medias, con el objetivo donde se queda: las misiones de sus paradas que
 * siguen abiertas (la página ya aplica las reglas de silvestre-checklist: un paso que se resuelve
 * en sí mismo solo deja la parada de su verde y las de un paso posterior; open-stops.ts) y la
 * madre de una hija que se queda a medias, en el objetivo donde empieza esa hija.
 */
function openIn(m: ChecklistModel, index: number): Map<number, number> {
  const quests = mandatory(m.steps[index])
  const open = new Map(
    quests.flatMap((quest) =>
      quest.stop != null ? [[quest.id, parked(m, quest.id, quest.stop)]] : [],
    ),
  )
  for (let grew = true; grew;) {
    grew = false
    for (const quest of quests) {
      if (open.has(quest.id)) continue
      const waits = (m.parents[quest.id] ?? []).find(([, kids]) =>
        kids.some((kid) => open.has(kid)),
      )
      if (waits) {
        open.set(quest.id, parked(m, quest.id, waits[0]))
        grew = true
      }
    }
  }
  return open
}

/**
 * Lo que el paso deja para uno posterior: la que lleva la marca y la madre que espera a una hija
 * que la lleva. El paso que cierra este no las termina.
 */
function laterSet(m: ChecklistModel, index: number): Set<number> {
  const quests = mandatory(m.steps[index])
  const later = new Set(quests.flatMap((quest) => (quest.later ? [quest.id] : [])))
  for (let grew = true; grew;) {
    grew = false
    for (const quest of quests) {
      if (later.has(quest.id)) continue
      if ((m.parents[quest.id] ?? []).some(([, kids]) => kids.some((kid) => later.has(kid)))) {
        later.add(quest.id)
        grew = true
      }
    }
  }
  return later
}

/**
 * Al cerrarlo, al paso no le falta nada: sus obligatorias terminadas, salvo las que deja para un
 * paso posterior, que basta con que hayan llegado a su parada (closingPlan de silvestre-checklist).
 */
function closable(p: Progress, m: ChecklistModel, index: number) {
  const open = openIn(m, index)
  const later = laterSet(m, index)
  return mandatory(m.steps[index]).every((quest) => {
    if (storedFinished(p, m, quest.id)) return true
    const at = p.quests[quest.id]?.o
    return later.has(quest.id) && typeof at === 'number' && at >= (open.get(quest.id) ?? 0)
  })
}

/**
 * Si lo de los prerrequisitos (el «paso» 0) o el paso n ya se gastó. Lo de los prerrequisitos se
 * gasta al completar los suyos (`pres`) o, sin ninguno, al completarlos todos; sin prerrequisitos
 * en la checklist, nunca solo (rowCovered de silvestre-checklist).
 */
export function partUsed(p: Progress, m: ChecklistModel, n: number, pres: string[] = []) {
  if (n !== 0) return stepDone(p, m, n - 1)
  const keys = pres.length ? pres : m.prerequisites
  return keys.length > 0 && keys.every((key) => Boolean(p.prereqs[`${m.id}:${key}`]))
}

/**
 * Terminada por algo que se guarda: aquí, en otro paso o checklist, porque otra la pide o con
 * una de sus misiones. No la que el juego termina sola: esa no se guarda, y un paso que solo
 * queda hecho por ella tampoco.
 */
const storedFinished = (p: Progress, m: ChecklistModel, id: number) =>
  finishedEntry(m, id, p.quests[id]) || impliedBy(p, m, id) !== null || anyBy(p, m, id) !== null

const allFinished = (p: Progress, m: ChecklistModel, index: number) => {
  const quests = mandatory(m.steps[index])
  return quests.length > 0 && quests.every((quest) => storedFinished(p, m, quest.id))
}

export function questState(p: Progress, m: ChecklistModel, index: number, id: number): QuestState {
  const step = m.steps[index]
  const entry = p.quests[id]
  const finished = finishedEntry(m, id, entry)
  if (finished && (!entry.by || isSelf(m, entry.by.c))) {
    const other = entry.by?.s && entry.by.s !== step.id ? m.index.get(entry.by.s) : undefined
    return other === undefined ? { done: true } : { done: true, lock: { step: other + 1 } }
  }
  const need = impliedBy(p, m, id)
  if (need !== null) return { done: true, lock: { need } }
  const alone = aloneBy(p, m, id)
  if (alone !== null) return { done: true, lock: { alone } }
  const any = anyBy(p, m, id)
  if (any !== null) return { done: true, lock: { any } }
  // Hecha en otra checklist, y aquí no: lo dice aunque su paso esté marcado (markFinishedSteps
  // marca el paso cuyas misiones se terminaron en otra).
  if (finished) return { done: true, elsewhere: m.names[String(entry.by!.c)] ?? null }
  const row = step.quests.find((quest) => quest.id === id)
  if (row?.kind === 'mandatory' && stepDone(p, m, index)) return { done: true }
  const at = typeof entry?.o === 'number' && entry.o > 0 ? entry.o : undefined
  if (at === undefined) return { done: false }
  const wait = (m.parents[id] ?? [])
    .filter(([from]) => parked(m, id, from) === at)
    .flatMap(([, kids]) => kids)
    .filter((kid) => !questFinished(p, m, kid))
  return { done: false, at, ...(wait.length > 0 && { wait }) }
}

// `gone` no se copia: `forget` lo sustituye, nunca lo toca.
const copy = (p: Progress): Progress => ({
  ...p,
  quests: { ...p.quests },
  steps: { ...p.steps },
  prereqs: { ...p.prereqs },
  owned: { ...p.owned },
})

/**
 * Marca el paso sobre `next` (ya copiado): sus obligatorias, sus paradas y lo que deja a medias
 * en los que cierra. Con `markClosed`, un paso cerrado al que ya no le falta nada queda marcado.
 */
function mark(
  next: Progress,
  m: ChecklistModel,
  index: number,
  now: number,
  { markClosed = true, explicit = true, untouchedOnly = false } = {},
) {
  const step = m.steps[index]
  const by = { c: m.id, s: step.id }
  // Al cargar, un paso que ya se desmarcó no trae otra vez la opcional que se desmarcó en él.
  const touched = untouchedOnly && next.steps[step.id] !== undefined
  next.steps[step.id] = { done: true, at: now }
  const open = openIn(m, index)
  for (const quest of mandatory(step)) {
    // Marcado a mano, las que otra pide terminadas también se apuntan a este paso, para que se
    // desmarquen aquí. Marcado solo (al terminar sus misiones), siguen pedidas por la otra.
    const done = explicit
      ? finishedEntry(m, quest.id, next.quests[quest.id])
      : questFinished(next, m, quest.id)
    if (done) continue
    const stop = open.get(quest.id)
    const was = next.quests[quest.id]?.o
    next.quests[quest.id] =
      stop === undefined
        ? { o: 'done', by, at: now }
        : { o: Math.max(stop, typeof was === 'number' ? was : 0), by, at: now }
  }
  // Las opcionales que termina este paso sin llevarlas (optionalDoneBy).
  for (const id of m.optionalDoneBy.get(step.id) ?? []) {
    if (touched && next.gone?.quests[id] !== undefined) continue
    if (!finishedEntry(m, id, next.quests[id])) next.quests[id] = { o: 'done', by, at: now }
  }
  for (const closed of m.closes.get(step.id) ?? []) {
    const at = m.index.get(closed)
    if (at === undefined) continue
    // Al cargar (markFinishedSteps), un paso ya tocado se queda como está, con sus misiones.
    if (untouchedOnly && next.steps[closed] !== undefined) continue
    const later = laterSet(m, at)
    for (const [quest, stop] of openIn(m, at)) {
      if (questFinished(next, m, quest)) continue
      // Lo que termina un paso posterior llega a su parada (lo del paso cerrado está hecho),
      // pero no se termina: lo termina el paso que la lleva.
      const was = next.quests[quest]?.o
      if (!later.has(quest)) next.quests[quest] = { o: 'done', by, at: now }
      else if (typeof was !== 'number' || was < stop) next.quests[quest] = { o: stop, by, at: now }
    }
    if (!markClosed || stepDone(next, m, at)) continue
    if (closable(next, m, at) || !mandatory(m.steps[at]).length) {
      next.steps[closed] = { done: true, at: now }
    }
  }
}

/** Los pasos que con este cambio tienen todas sus obligatorias hechas quedan marcados. */
function complete(before: Progress, next: Progress, m: ChecklistModel, now: number): Progress {
  for (let round = 0; round < m.steps.length; round++) {
    const index = m.steps.findIndex(
      (_, at) => !stepDone(next, m, at) && allFinished(next, m, at) && !allFinished(before, m, at),
    )
    if (index < 0) break
    mark(next, m, index, now, { explicit: false })
  }
  return next
}

/**
 * Los pasos sin marcar con todas sus obligatorias terminadas quedan marcados (`auto`), como si su
 * última se hubiera terminado aquí: lo terminado en otra checklist (el Silvestre), en una guía o
 * en otro aparato ya lo estaba al abrir esta, y ningún clic de aquí dispara `complete`. También
 * los que llevan un `done: false`: lo dejan desmarcar una misión y el «Reiniciar» de antes del
 * 2026-12-20 (en todos los pasos), y no dice nada de lo que se terminó después. Un paso marcado
 * así vuelve a nunca tocado si sus misiones dejan de estar terminadas (desmarcadas en la otra):
 * desmarcada en una, lo está en todas. Un paso marcado a mano se queda así. Sin nada que cambiar,
 * devuelve el mismo progreso.
 */
export function markFinishedSteps(p: Progress, m: ChecklistModel, now: number): Progress {
  const stale = (next: Progress) =>
    m.steps.findIndex((step, at) => next.steps[step.id]?.auto && !allFinished(next, m, at))
  const pending = (next: Progress) =>
    m.steps.findIndex((step, at) => !stepDone(next, m, at) && allFinished(next, m, at))
  if (stale(p) < 0 && pending(p) < 0) return p
  const next = copy(p)
  for (let round = 0; round < m.steps.length; round++) {
    const index = stale(next)
    if (index < 0) break
    // Lo que dejó terminado al marcarse (las paradas de los que cierra, con su misma hora) se
    // va con él; lo marcado a mano después en el paso se queda.
    const id = m.steps[index].id
    const at = next.steps[id].at
    delete next.steps[id]
    forget(next, 'steps', [id], now)
    const left = Object.entries(next.quests).filter(
      ([, entry]) => entry.by && isSelf(m, entry.by.c) && entry.by.s === id && entry.at === at,
    )
    for (const [quest] of left) delete next.quests[quest]
    forget(
      next,
      'quests',
      left.map(([quest]) => quest),
      now,
    )
  }
  for (let round = 0; round < m.steps.length; round++) {
    const index = pending(next)
    if (index < 0) break
    const id = m.steps[index].id
    // Nunca antes que el desmarcado que sustituye (otro aparato con el reloj adelantado): al
    // mezclarlos, a la misma hora gana el marcado.
    const at = Math.max(now, next.steps[id]?.at ?? 0)
    mark(next, m, index, at, { explicit: false, untouchedOnly: true })
    next.steps[id] = { done: true, at, auto: true }
  }
  return next
}

/**
 * Marca varios pasos tal cual, sin marcar ningún otro: para traer progreso de otro sitio (la
 * checklist antigua), donde lo marcado ya es lo que es.
 */
export function markSteps(
  p: Progress,
  m: ChecklistModel,
  indices: number[],
  now: number,
): Progress {
  const next = copy(p)
  for (const index of indices)
    if (m.steps[index] && !stepDone(next, m, index))
      mark(next, m, index, now, { markClosed: false })
  return next
}

/**
 * Las obligatorias del paso terminadas fuera de él que se desmarcan con él: las de otra
 * checklist y las marcadas desde una guía. No las que aquí no se pueden deshacer (questState):
 * las de otro paso de esta checklist y las que siguen hechas porque otra las pide. `without` es
 * el progreso ya sin lo que terminó el paso.
 */
function undoneWith(without: Progress, m: ChecklistModel, index: number): string[] {
  let ids = mandatory(m.steps[index]).flatMap(({ id }) => {
    const entry = without.quests[id]
    if (!finishedEntry(m, id, entry)) return []
    const { by } = entry
    return by?.s && isSelf(m, by.c) && m.index.has(by.s) ? [] : [id]
  })
  for (;;) {
    const quests = { ...without.quests }
    for (const id of ids) delete quests[id]
    const free = ids.filter((id) => !storedFinished({ ...without, quests }, m, id))
    if (free.length === ids.length) return ids.map(String)
    ids = free
  }
}

/**
 * Marca o desmarca un paso a mano. Desmarcarlo desmarca sus misiones, también las hechas en otra
 * checklist o desde una guía: un paso con todo terminado sale siempre marcado
 * (markFinishedSteps). Si aun así le queda todo terminado (en otro paso, o porque lo pide otra
 * misión hecha), no se puede desmarcar: devuelve el mismo progreso.
 */
export function setStep(
  p: Progress,
  m: ChecklistModel,
  index: number,
  on: boolean,
  now: number,
): Progress {
  const step = m.steps[index]
  if (!step || stepDone(p, m, index) === on) return p
  const next = copy(p)
  if (on) {
    mark(next, m, index, now)
    return complete(p, next, m, now)
  }
  next.steps[step.id] = { done: false, at: now }
  const left = Object.entries(next.quests).filter(
    ([, entry]) => entry.by && isSelf(m, entry.by.c) && entry.by.s === step.id,
  )
  for (const [id] of left) delete next.quests[id]
  const others = undoneWith(next, m, index)
  for (const id of others) {
    // Como al desmarcarla sola (setQuest): el paso de la otra checklist que la apuntó, también.
    const by = next.quests[id].by
    delete next.quests[id]
    const elsewhere = by && !isSelf(m, by.c) ? by.s : undefined
    if (elsewhere && next.steps[elsewhere]?.done) next.steps[elsewhere] = { done: false, at: now }
  }
  if (allFinished(next, m, index)) return p
  forget(next, 'quests', [...left.map(([id]) => id), ...others], now)
  // Lo que este dejó terminado de los que cierra vuelve a su parada, si siguen marcados.
  for (const closed of m.closes.get(step.id) ?? []) {
    const at = m.index.get(closed)
    if (at === undefined || !stepDone(next, m, at)) continue
    // También lo que termina un paso posterior: el cerrado lo deja en su parada.
    for (const [quest, stop] of openIn(m, at)) {
      if (!questFinished(next, m, quest)) {
        next.quests[quest] = { o: stop, by: { c: m.id, s: closed }, at: now }
      }
    }
  }
  // Los demás pasos que se marcaron solos con esas misiones vuelven a pendiente ya, no al recargar.
  return markFinishedSteps(next, m, now)
}

/** Lo que hay que desmarcar antes: un paso (su número) o una misión, con el paso donde se desmarca. */
export type StepRemedy = { step: number } | { quest: number; in?: number }

/** Por qué un paso hecho no se puede desmarcar y qué hacer. */
export interface StepBlock {
  /** Otro paso terminó sus misiones, otra misión hecha las pide o una hecha vale por su fila genérica. */
  why: { step: number } | { need: number } | { any: number }
  undo: StepRemedy
  /** Desmarcado eso: el paso se desmarca con ello, ya se puede desmarcar, o aún queda otra cosa. */
  then: 'undone' | 'free' | 'more'
  /** El paso lleva una sola obligatoria. */
  single: boolean
}

/**
 * Dónde se desmarca una misión terminada: en su fila, si aquí se puede, o con el paso que la
 * terminó (el que cierra una parada no lleva su fila); si no es de esta checklist, fuera. La que
 * terminó sola el juego, con la última de las suyas.
 */
function remediesFor(p: Progress, m: ChecklistModel, id: number): StepRemedy[] {
  const entry = p.quests[id]
  if (!finishedEntry(m, id, entry)) {
    const alone = aloneBy(p, m, id)
    return alone === null ? [] : remediesFor(p, m, alone)
  }
  const row = m.steps.findIndex(
    (step, index) =>
      step.quests.some((quest) => quest.id === id && quest.kind !== 'take') &&
      !questState(p, m, index, id).lock,
  )
  const own = entry.by?.s && isSelf(m, entry.by.c) ? m.index.get(entry.by.s) : undefined
  const undo: StepRemedy[] = []
  if (row >= 0) undo.push({ quest: id, in: row + 1 })
  if (own !== undefined) undo.push({ step: own + 1 })
  return undo.length ? undo : [{ quest: id }]
}

const applyRemedy = (p: Progress, m: ChecklistModel, undo: StepRemedy, now: number) =>
  'step' in undo
    ? setStep(p, m, undo.step - 1, false, now)
    : undo.in === undefined
      ? markFinishedSteps(markQuest(p, undo.quest, false, now), m, now)
      : setQuest(p, m, undo.in - 1, undo.quest, false, now)

/**
 * Lo que impide desmarcar el paso (setStep devuelve el mismo progreso), o null si se puede. Lo
 * que aconseja está probado sobre el progreso: primero lo que basta por sí solo; si hacen falta
 * varias cosas, una que se pueda desmarcar ya, y al volver a intentarlo sale la siguiente.
 */
export function stepBlock(
  p: Progress,
  m: ChecklistModel,
  index: number,
  now: number,
  seen: readonly number[] = [],
): StepBlock | null {
  if (!stepDone(p, m, index) || setStep(p, m, index, false, now) !== p) return null
  const quests = mandatory(m.steps[index])
  const finished = (id: number) => finishedEntry(m, id, p.quests[id]) || aloneBy(p, m, id) !== null
  const needing = (id: number) =>
    (m.requiredBy.get(id) ?? []).filter(finished).map((need) => ({ why: { need }, id: need }))
  const causes: { why: StepBlock['why']; id: number }[] = quests.flatMap(({ id }) => {
    const by = p.quests[id]?.by
    const other = by?.s && isSelf(m, by.c) ? m.index.get(by.s) : undefined
    const members = m.anyOf.get(id) ?? []
    return [
      ...(other !== undefined && other !== index && finishedEntry(m, id, p.quests[id])
        ? [{ why: { step: other + 1 }, id }]
        : []),
      ...needing(id),
      ...members.filter(finished).map((any) => ({ why: { any }, id: any })),
      ...members.flatMap(needing),
    ]
  })
  let first: StepBlock | null = null
  const options = causes.flatMap(({ why, id }) => {
    const undo = remediesFor(p, m, id)
    // Lo de otro paso, con el paso; si solo se marcó allí la misión, con ella.
    if ('step' in why) undo.reverse()
    return undo.map((remedy) => ({ why, undo: remedy }))
  })
  for (const { why, undo: wanted } of options) {
    let undo = wanted
    let after = applyRemedy(p, m, undo, now)
    if (after === p && 'step' in undo && ![...seen, index].includes(undo.step - 1)) {
      // Ese paso tampoco se puede desmarcar: antes va lo que lo impide a él.
      const inner = stepBlock(p, m, undo.step - 1, now, [...seen, index])
      if (!inner) continue
      undo = inner.undo
      after = applyRemedy(p, m, undo, now)
    }
    // Una misión que seguiría saliendo hecha (la pide otra, terminada) no es la que va antes.
    if (after === p || ('quest' in undo && questFinished(after, m, undo.quest))) continue
    const then = !stepDone(after, m, index)
      ? 'undone'
      : setStep(after, m, index, false, now) !== after
        ? 'free'
        : 'more'
    const block: StepBlock = { why, undo, then, single: quests.length === 1 }
    if (then !== 'more') return block
    first ??= block
  }
  return first
}

export function setQuest(
  p: Progress,
  m: ChecklistModel,
  index: number,
  id: number,
  on: boolean,
  now: number,
): Progress {
  const step = m.steps[index]
  const state = questState(p, m, index, id)
  if (!step || state.lock || state.done === on) return p
  const next = copy(p)
  const by = { c: m.id, s: step.id }
  if (on) {
    next.quests[id] = { o: 'done', by, at: now }
    return complete(p, next, m, now)
  }
  // El progreso es uno: desmarcada aquí, lo está en todas. Si la apuntó un paso marcado de otra
  // checklist, ese paso también se desmarca, como al desmarcarla allí.
  const own = next.quests[id]
  delete next.quests[id]
  // Una misión que no estaba marcada no deja marca de borrado: nada que borrar en otra copia.
  const undone = own ? [String(id)] : []
  const elsewhere = own?.by && !isSelf(m, own.by.c) ? own.by.s : undefined
  if (elsewhere && next.steps[elsewhere]?.done) next.steps[elsewhere] = { done: false, at: now }
  // Las de este paso que piden terminada a esta y apuntó este paso vuelven a lo suyo, como en
  // silvestre-checklist: sin ella no pueden estar terminadas.
  const dependents = new Set(m.requiredBy.get(id) ?? [])
  for (const quest of mandatory(step)) {
    const entry = next.quests[quest.id]
    if (dependents.has(quest.id) && entry?.by && isSelf(m, entry.by.c) && entry.by.s === step.id) {
      delete next.quests[quest.id]
      undone.push(String(quest.id))
    }
  }
  forget(next, 'quests', undone, now)
  if (stepDone(next, m, index)) {
    // Desmarcar una misión de un paso hecho lo desmarca, salvo si sus obligatorias siguen todas
    // terminadas (era una opcional, u otra misión hecha la pide). Las demás quedan como las dejaba el
    // paso: terminadas, o en su parada las que se quedan a medias. Nunca se termina nada.
    const was = next.steps[step.id]
    next.steps[step.id] = { done: false, at: now }
    const open = openIn(m, index)
    for (const quest of mandatory(step)) {
      if (quest.id === id || dependents.has(quest.id)) continue
      if (questFinished(next, m, quest.id) || next.quests[quest.id]) continue
      const stop = open.get(quest.id)
      next.quests[quest.id] =
        stop === undefined ? { o: 'done', by, at: now } : { o: stop, by, at: now }
    }
    if (allFinished(next, m, index)) next.steps[step.id] = was
  }
  // Como en setStep: los demás pasos siguen a sus misiones ya, no al recargar.
  return markFinishedSteps(next, m, now)
}

export function setPrereq(
  p: Progress,
  m: ChecklistModel,
  key: string,
  on: boolean,
  now: number,
): Progress {
  const prereqs = { ...p.prereqs }
  const next = { ...p, prereqs }
  if (on) prereqs[`${m.id}:${key}`] = now
  else {
    const id = `${m.id}:${key}`
    const was = Object.hasOwn(prereqs, id)
    delete prereqs[id]
    if (was) forget(next, 'prereqs', [id], now)
  }
  return next
}

export function setOwned(p: Progress, keys: string[], on: boolean, now: number): Progress {
  const owned = { ...p.owned }
  const next = { ...p, owned }
  // Al desmarcar solo se apunta lo que estaba marcado: un hueco pide sus partes y la entera.
  const was = keys.filter((key) => Object.hasOwn(owned, key))
  for (const key of keys) {
    if (on) owned[key] = now
    else delete owned[key]
  }
  if (!on) forget(next, 'owned', was, now)
  return next
}

/**
 * Lo hecho, pesado por el nivel de las misiones de cada paso: un paso marcado vale su peso y,
 * sin marcar, sus misiones terminadas. Con un decimal: 100 solo con todos los pasos marcados y
 * 0 solo sin nada, como silvestre-checklist.
 */
export function progressPct(p: Progress, m: ChecklistModel): number {
  let points = 0
  m.steps.forEach((step, index) => {
    if (stepDone(p, m, index)) {
      points += step.w
      return
    }
    step.quests.forEach((quest, at) => {
      if (step.shares[at] && questFinished(p, m, quest.id)) points += step.shares[at]
    })
  })
  if (!points || !m.total) return 0
  if (stepsDone(p, m) === m.steps.length) return 100
  return Math.min(99.9, Math.max(0.1, Math.round((points / m.total) * 1000) / 10))
}

export interface ResetChoice {
  steps: boolean
  prereqs: boolean
  owned: boolean
}

/**
 * Lo conseguido es de esta checklist: lo de uno de sus pasos, o un objeto de sus Objetos
 * (`whole`) marcado entero o para sus prerrequisitos («#pre»).
 */
export function ownedInChecklist(key: string, m: ChecklistModel, whole: Set<string>): boolean {
  const [item, step] = ownedParts(key)
  if (step === PREREQUISITE_PART) return whole.has(item)
  return step ? m.index.has(step) : whole.has(key)
}

/**
 * Borra lo de esta checklist que se elija: sus pasos y las misiones que terminó, sus
 * prerrequisitos y los objetos de sus pasos y de sus prerrequisitos (`wholeKeys`: los de sus
 * Objetos). Lo de las demás checklists no se toca, así que los pasos con todo terminado en otra
 * siguen marcados.
 */
export function resetChecklist(
  p: Progress,
  m: ChecklistModel,
  choice: ResetChoice,
  wholeKeys: string[],
  now: number,
): Progress {
  const next = copy(p)
  if (choice.steps) {
    const route = new Set(m.steps.flatMap((step) => step.quests.map((quest) => String(quest.id))))
    // Borrados, como nunca tocados: los que otra checklist dejó con todo terminado vuelven a
    // quedar marcados (markFinishedSteps, al final).
    const ids = [...m.index.keys()]
    for (const id of ids) delete next.steps[id]
    forget(next, 'steps', ids, now)
    const left = Object.entries(next.quests)
      .filter(([id, entry]) => (entry.by ? isSelf(m, entry.by.c) : route.has(id)))
      .map(([id]) => id)
    for (const id of left) delete next.quests[id]
    forget(next, 'quests', left, now)
  }
  if (choice.prereqs) {
    const left = Object.keys(next.prereqs).filter((key) => key.startsWith(`${m.id}:`))
    for (const key of left) delete next.prereqs[key]
    forget(next, 'prereqs', left, now)
  }
  if (choice.owned) {
    const whole = new Set(wholeKeys)
    const left = Object.keys(next.owned).filter((key) => ownedInChecklist(key, m, whole))
    for (const key of left) delete next.owned[key]
    forget(next, 'owned', left, now)
  }
  return choice.steps ? markFinishedSteps(next, m, now) : next
}
