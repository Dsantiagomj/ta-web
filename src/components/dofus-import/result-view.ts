// Lo que se pinta del resultado, sacado de lo que dicen las capturas juntas (combine.ts).
import type { Catalog, CatalogQuest } from '@/lib/dofus-import/catalog'
import type { Combined, Reason } from '@/lib/dofus-import/combine'

export interface QuestLine {
  quest: CatalogQuest
  /** Sin él, el jugador la desmarcó. */
  reason?: Reason
}

export interface ResultGroup {
  category: number
  name: string | undefined
  lines: QuestLine[]
  marked: number
  /** Las que el juego cuenta en el grupo, si se vio. */
  total: number | undefined
}

export interface ResultView {
  count: number
  reasons: [reason: Reason, count: number][]
  /** De mayor a menor. */
  groups: ResultGroup[]
  /** Los grupos a los que les faltan misiones por leer, antes el que más. */
  gaps: { category: number; name: string | undefined; have: number; total: number }[]
  /** Las que faltan por leer en grupos que no se vieron. */
  unseen: number
  achievements: string[]
}

const REASONS: Reason[] = ['read', 'achievement', 'group', 'before']

export function resultView(
  { quests, unticked, groups, total, achievements }: Combined,
  catalog: Catalog,
): ResultView {
  const lines = new Map<number, QuestLine[]>()
  const add = (id: number, reason?: Reason) => {
    const quest = catalog.quest.get(id)
    if (!quest) return
    const list = lines.get(quest.category) ?? []
    list.push({ quest, ...(reason && { reason }) })
    lines.set(quest.category, list)
  }
  for (const [id, reason] of quests) add(id, reason)
  // La que se desmarcó sigue a la vista, para poder volver a marcarla.
  for (const id of unticked) add(id)

  const markedIn = (category: number) =>
    (lines.get(category) ?? []).filter(({ reason }) => reason).length
  const gaps = [...groups]
    .map(([category, inGame]) => ({
      category,
      name: catalog.questCategoryNames.get(category),
      have: Math.min(inGame, markedIn(category)),
      total: inGame,
    }))
    .filter(({ have, total: inGame }) => have < inGame)
    .sort((a, b) => b.total - b.have - (a.total - a.have))
  const seen = [...groups.values()].reduce((sum, count) => sum + count, 0)
  const markedElsewhere = [...lines.keys()]
    .filter((category) => !groups.has(category))
    .reduce((sum, category) => sum + markedIn(category), 0)

  return {
    count: quests.size,
    reasons: REASONS.flatMap((reason): [Reason, number][] => {
      const count = [...quests.values()].filter((value) => value === reason).length
      return count > 0 ? [[reason, count]] : []
    }),
    groups: [...lines]
      .map(([category, list]) => ({
        category,
        name: catalog.questCategoryNames.get(category),
        lines: list.sort(
          (a, b) => (a.quest.level ?? 0) - (b.quest.level ?? 0) || a.quest.id - b.quest.id,
        ),
        marked: markedIn(category),
        total: groups.get(category),
      }))
      .sort((a, b) => b.lines.length - a.lines.length || a.category - b.category),
    gaps,
    unseen: total === null ? 0 : Math.max(0, total - seen - markedElsewhere),
    achievements: [...achievements].flatMap((id) => catalog.achievement.get(id)?.name ?? []),
  }
}

/** Los grupos de una zona, también los que se vieron y de los que no se leyó ninguna misión. */
export function groupsOf(
  { groups, gaps }: Pick<ResultView, 'groups' | 'gaps'>,
  categories: readonly number[],
): ResultGroup[] {
  return categories.flatMap((category): ResultGroup[] => {
    const read = groups.find((group) => group.category === category)
    if (read) return [read]
    const gap = gaps.find((group) => group.category === category)
    return gap ? [{ category, name: gap.name, lines: [], marked: 0, total: gap.total }] : []
  })
}
