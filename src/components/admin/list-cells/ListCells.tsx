import { headers } from 'next/headers'
import type { DefaultServerCellComponentProps, Payload, TypedUser } from 'payload'
import { cache } from 'react'

import {
  coverageText,
  guideCoverage,
  indexQuestPlaces,
  placeText,
} from '@/lib/achievements/list-columns'
import type { AchievementPageLite } from '@/lib/achievements/route-model'

// Las celdas de las columnas que el panel añade a las listas (S6). Son de servidor: una sola
// lectura por petición (cache de React) sirve a todas las filas de la tabla. Leen como la
// cuenta del panel que mira la lista (overrideAccess: false), como Pendiente y el buscador.

/** La cuenta del panel de esta petición, por su sesión; null si no hay. */
const panelUser = cache(async (payload: Payload): Promise<TypedUser | null> => {
  const { user } = await payload.auth({ headers: await headers() })
  return user ?? null
})

/** Las misiones con una guía publicada, según lo que esa cuenta puede leer. */
const publishedGuideQuests = cache(
  async (payload: Payload, user: TypedUser): Promise<Set<number>> => {
    const { docs } = await payload.find({
      collection: 'quest-guides',
      depth: 0,
      pagination: false,
      select: { quest: true },
      where: { _status: { equals: 'published' } },
      overrideAccess: false,
      user,
    })
    return new Set(
      docs
        .map((doc) => (typeof doc.quest === 'object' ? doc.quest?.id : doc.quest))
        .filter((id): id is number => typeof id === 'number'),
    )
  },
)

/** Por misión, su logro y dónde va en él, con el borrador más reciente de cada logro. */
const questPlaceIndex = cache(async (payload: Payload, user: TypedUser) => {
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    depth: 0,
    draft: true,
    pagination: false,
    overrideAccess: false,
    user,
  })
  return indexQuestPlaces(docs as AchievementPageLite[])
})

/** «Misiones con guía» de la lista de logros: «3 de 7» con una barra. */
export async function GuideCoverageCell({ payload, rowData }: DefaultServerCellComponentProps) {
  // Payload también pinta la celda fuera de la tabla, sin fila: entonces no hay nada que contar.
  if (!rowData) return null
  const user = await panelUser(payload)
  if (!user) return null
  const coverage = guideCoverage(
    rowData as AchievementPageLite,
    await publishedGuideQuests(payload, user),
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
  // Payload también pinta la celda fuera de la tabla, sin fila: entonces no hay logro que decir.
  if (!rowData) return null
  const user = await panelUser(payload)
  if (!user) return null
  const quest = typeof rowData.quest === 'object' ? rowData.quest?.id : rowData.quest
  const entry =
    typeof quest === 'number' ? (await questPlaceIndex(payload, user)).get(quest) : undefined
  return <span className={entry ? undefined : 'ta-cell-muted'}>{placeText(entry)}</span>
}
