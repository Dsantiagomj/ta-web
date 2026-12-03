import type { DefaultServerCellComponentProps, Payload } from 'payload'
import { cache } from 'react'

import {
  coverageText,
  guideCoverage,
  indexQuestPlaces,
  placeText,
} from '@/lib/achievements/list-columns'
import type { AchievementPageLite } from '@/lib/achievements/route-model'

// Las celdas de las columnas que el panel añade a las listas (S6). Son de servidor: una sola
// lectura por petición (cache de React) sirve a todas las filas de la tabla. Solo leen
// guías y logros, que cualquier cuenta del panel ya puede leer entera.

/** Las misiones con una guía publicada. */
const publishedGuideQuests = cache(async (payload: Payload): Promise<Set<number>> => {
  const { docs } = await payload.find({
    collection: 'quest-guides',
    depth: 0,
    pagination: false,
    select: { quest: true },
    where: { _status: { equals: 'published' } },
  })
  return new Set(
    docs
      .map((doc) => (typeof doc.quest === 'object' ? doc.quest?.id : doc.quest))
      .filter((id): id is number => typeof id === 'number'),
  )
})

/** Por misión, su logro y dónde va en él, con el borrador más reciente de cada logro. */
const questPlaceIndex = cache(async (payload: Payload) => {
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    depth: 0,
    draft: true,
    pagination: false,
  })
  return indexQuestPlaces(docs as AchievementPageLite[])
})

/** «Misiones con guía» de la lista de logros: «3 de 7» con una barra. */
export async function GuideCoverageCell({ payload, rowData }: DefaultServerCellComponentProps) {
  const coverage = guideCoverage(
    rowData as AchievementPageLite,
    await publishedGuideQuests(payload),
  )
  const share = coverage.total ? coverage.guided / coverage.total : 0
  return (
    <span className="ta-coverage">
      <span>{coverageText(coverage)}</span>
      {coverage.total > 0 && (
        <meter className="ta-coverage__bar" min={0} max={1} value={share} aria-hidden="true" />
      )}
    </span>
  )
}

/** «Logro» de la lista de guías: «El monárquico · paso 4 · vía No traidor». */
export async function GuidePlaceCell({ payload, rowData }: DefaultServerCellComponentProps) {
  const quest = typeof rowData.quest === 'object' ? rowData.quest?.id : rowData.quest
  const entry = typeof quest === 'number' ? (await questPlaceIndex(payload)).get(quest) : undefined
  return <span className={entry ? undefined : 'ta-cell-muted'}>{placeText(entry)}</span>
}
