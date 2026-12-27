// Lo que dicen todas las capturas juntas: qué misiones se marcarían y por qué.
import type { Catalog } from './catalog'
import type { AchievementRow, CaptureRead, QuestRow } from './read'

/**
 * Por qué se marca una misión: se leyó, su grupo está completo, la pide un logro conseguido o hacía
 * falta para llegar a otra.
 */
export type Reason = 'read' | 'group' | 'achievement' | 'before'

export interface Combined {
  quests: Map<number, Reason>
  /** Las que se marcarían si el jugador no las hubiera desmarcado. */
  unticked: Set<number>
  /** Filas que se parecen a una misión sin seguridad: el jugador decide. */
  doubts: Map<number, QuestRow & { id: number }>
  /** Filas de las que no se sabe qué misión son. */
  unnamed: QuestRow[]
  /** Cuántas terminadas dice el juego que hay en cada grupo. */
  groups: Map<number, number>
  /** Cuántas terminadas dice el juego que hay en total, si se vio la pestaña. */
  total: number | null
  achievements: Set<number>
}

type Read =
  | Extract<CaptureRead, { kind: 'quests' | 'unknown' }>
  | { kind: 'achievements'; rows: Pick<AchievementRow, 'id' | 'done'>[]; complete: number[] }

/** `choices`: lo que el jugador marcó o desmarcó a mano; manda sobre todo lo demás. */
export function combine(
  reads: Read[],
  catalog: Catalog,
  choices: ReadonlyMap<number, boolean> = new Map(),
): Combined {
  const quests: Combined['quests'] = new Map()
  const unticked: Combined['unticked'] = new Set()
  const doubts: Combined['doubts'] = new Map()
  const unnamed: QuestRow[] = []
  const groups: Combined['groups'] = new Map()
  const achievements = new Set<number>()
  let total: number | null = null

  const mark = (id: number, reason: Reason) => {
    if (!catalog.quest.has(id)) return
    if (choices.get(id) === false) unticked.add(id)
    else if (!quests.has(id)) quests.set(id, reason)
  }

  for (const read of reads) {
    if (read.kind === 'quests') {
      if (read.total !== null) total = Math.max(total ?? 0, read.total)
      for (const { category, count } of read.groups)
        groups.set(category, Math.max(groups.get(category) ?? 0, count))
      for (const row of read.rows) {
        const { id } = row
        if (id === undefined) unnamed.push(row)
        else if (row.sure || choices.get(id)) mark(id, 'read')
        else doubts.set(id, { ...row, id })
      }
    } else if (read.kind === 'achievements') {
      for (const row of read.rows) if (row.done) achievements.add(row.id)
      for (const { id, category } of catalog.achievement.values())
        if (read.complete.includes(category)) achievements.add(id)
    }
  }

  for (const { id, category } of catalog.quest.values())
    if (groups.get(category) === catalog.totals.get(category)) mark(id, 'group')

  // Un logro puede pedir otros. Un Set recorrido mientras crece visita también lo añadido.
  for (const id of achievements) {
    const achievement = catalog.achievement.get(id)
    if (!achievement) continue
    for (const quest of achievement.quests) mark(quest, 'achievement')
    for (const need of achievement.needs) achievements.add(need)
  }
  for (const id of quests.keys())
    for (const before of catalog.quest.get(id)!.before) mark(before, 'before')
  // Dudosa en una captura y segura por otra razón: no hay nada que revisar.
  for (const id of [...quests.keys(), ...unticked]) doubts.delete(id)

  return { quests, unticked, doubts, unnamed, groups, total, achievements }
}
