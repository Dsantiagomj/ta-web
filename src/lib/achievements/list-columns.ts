// Las columnas que el panel añade a las listas de logros y de guías de misiones (S6). Puro:
// lo que se enseña sale de los documentos que ya trajo la celda, sin red.
import { questPlaces, type AchievementPageLite, type QuestPlace } from './route-model'
import { achievementStrings } from './strings'

const t = achievementStrings.editor.columns

export interface GuideCoverage {
  guided: number
  total: number
}

/** Las misiones distintas de un logro y cuántas tienen guía publicada. */
export function guideCoverage(
  page: Pick<AchievementPageLite, 'quests'>,
  guided: ReadonlySet<number>,
): GuideCoverage {
  const quests = new Set(
    (page.quests ?? [])
      .flatMap((row) => row.quests ?? [])
      .filter((id): id is number => typeof id === 'number'),
  )
  return { guided: [...quests].filter((id) => guided.has(id)).length, total: quests.size }
}

export const coverageText = ({ guided, total }: GuideCoverage) =>
  total === 0 ? t.noQuests : t.coverage(guided, total)

export interface IndexedPlace {
  id: number | string
  name: string
  place: QuestPlace
}

/** Por misión, el primer logro que la lleva y dónde va en él. */
export function indexQuestPlaces(pages: AchievementPageLite[]): Map<number, IndexedPlace> {
  const index = new Map<number, IndexedPlace>()
  for (const page of pages) {
    const quests = (page.quests ?? []).flatMap((row) => row.quests ?? [])
    for (const quest of quests) {
      if (typeof quest !== 'number' || index.has(quest)) continue
      const [found] = questPlaces([page], quest)
      if (found) index.set(quest, found)
    }
  }
  return index
}

/** «El monárquico · paso 4 · vía No traidor», o «Sin logro». */
export function placeText(entry: IndexedPlace | undefined): string {
  if (!entry) return t.noAchievement
  const parts = [entry.name, t.step(entry.place.step)]
  if (entry.place.path) parts.push(t.path(entry.place.path))
  return parts.join(' · ')
}
