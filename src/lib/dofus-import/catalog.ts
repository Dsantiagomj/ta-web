// El catálogo con el que se leen las capturas: las misiones del juego y los logros que se hacen con
// ellas. El servidor lo manda compacto (queries.ts), solo a Premium, y el navegador lo abre aquí.
import { nameIndex, type NameIndex } from './names'
import { QUEST_CATEGORIES } from './quest-categories'

/** Lo que viaja: tuplas, porque son miles. Todos los IDs son los de DofusDB. */
export interface ReadingData {
  /** `before`: las misiones que el juego exige terminar antes. */
  quests: [id: number, name: string, category: number, level: number | null, before: number[]][]
  /** `quests`: las que pide sin alternativa. `needs`: los logros que pide. */
  achievements: [id: number, name: string, category: number, quests: number[], needs: number[]][]
  achievementCategories: Record<number, string>
}

export interface CatalogQuest {
  id: number
  name: string
  category: number
  level: number | null
  before: number[]
}

export interface CatalogAchievement {
  id: number
  name: string
  category: number
  quests: number[]
  needs: number[]
}

type Named = { id: number; name: string }

export interface Catalog {
  quest: Map<number, CatalogQuest>
  achievement: Map<number, CatalogAchievement>
  questNames: NameIndex<CatalogQuest>
  achievementNames: NameIndex<CatalogAchievement>
  questCategories: NameIndex<Named>
  questCategoryNames: Map<number, string>
  achievementCategories: NameIndex<Named>
  achievementCategoryNames: Map<number, string>
  /** Cuántas misiones tiene cada grupo del juego. */
  totals: Map<number, number>
}

const byId = <T extends { id: number }>(list: T[]) => new Map(list.map((item) => [item.id, item]))
const named = (names: Map<number, string>) =>
  nameIndex([...names].map(([id, name]) => ({ id, name })))

export function openCatalog(data: ReadingData): Catalog {
  const quests = data.quests.map(([id, name, category, level, before]) => ({
    id,
    name,
    category,
    level,
    before,
  }))
  const achievements = data.achievements.map(([id, name, category, own, needs]) => ({
    id,
    name,
    category,
    quests: own,
    needs,
  }))
  const totals = new Map<number, number>()
  for (const { category } of quests) totals.set(category, (totals.get(category) ?? 0) + 1)
  const questCategoryNames = new Map(QUEST_CATEGORIES)
  const achievementCategoryNames = new Map(
    Object.entries(data.achievementCategories).map(([id, name]) => [Number(id), name]),
  )
  return {
    quest: byId(quests),
    achievement: byId(achievements),
    questNames: nameIndex(quests),
    achievementNames: nameIndex(achievements),
    questCategories: named(questCategoryNames),
    questCategoryNames,
    achievementCategories: named(achievementCategoryNames),
    achievementCategoryNames,
    totals,
  }
}
