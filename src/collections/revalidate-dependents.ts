import type { PayloadRequest, Where } from 'payload'

import type { Row } from './public-change'

// Qué páginas enseñan un documento que cambió (AGENTS.md, Revalidate on publish): la búsqueda
// inversa de lo que leen las páginas, para caducar solo esas. Cada función sigue a una lectura
// concreta; si una lectura empieza a enseñar otra cosa, su búsqueda tiene que seguirla.
//
// - Una guía de misión sale en la página de logro de su misión (su tarjeta y sus
//   «Necesitarás», src/lib/achievements/queries.ts), en la de los logros cuyas misiones la tienen
//   de requisito, en la guía de la misión anterior (la tarjeta «Siguiente misión»,
//   findNextQuest) y en las guías cuyas misiones la tienen de requisito (el enlace,
//   findPublishedGuideLinks), en las guías de las otras misiones de su fila de logro (si una sola
//   las explica todas, readSharedQuests) y en las páginas de logro que la enlazan en sus requisitos.
// - Una página de logro sale en las guías de sus misiones (las migas y «Misión 2 de 3»,
//   findGuideAchievement) y en todas las de su metalogro (la lista del grupo).
// - Un metalogro sale en sus páginas de logro y en las guías de sus misiones (las migas).
//
// Las guías de Dofus (30) y las checklists (4) se caducan enteras: son pocas y leen mucho.
//
// Las búsquedas van fuera de la transacción del guardado (sin `req` en find): solo leen otros
// documentos, ya guardados, y una consulta que falla dentro de la transacción la aborta en
// Postgres, con lo que el guardado se perdería aunque el error se capture.

export interface Shown {
  guides: string[]
  achievements: string[]
}

const idOf = (value: unknown): number | null => {
  if (typeof value === 'number') return value
  if (typeof value === 'object' && value !== null && 'id' in value) {
    const { id } = value as { id: unknown }
    return typeof id === 'number' ? id : null
  }
  return null
}

/** Los IDs, sin repetir, de una lista de relaciones (IDs o documentos poblados). */
export const ids = (values: unknown[]): number[] => [
  ...new Set(values.map(idOf).filter((id): id is number => id !== null)),
]

/** Las misiones de las filas de una página de logro: `quests[].quests[]`. */
export const achievementQuestIds = (rows: Row[]): number[] =>
  ids(
    rows.flatMap((row) =>
      ((row.quests ?? []) as { quests?: unknown[] | null }[]).flatMap(
        (group) => group.quests ?? [],
      ),
    ),
  )

async function slugs(
  req: PayloadRequest,
  collection: 'quest-guides' | 'achievement-pages',
  where: Where,
): Promise<string[]> {
  const { docs } = await req.payload.find({
    collection,
    where,
    select: { slug: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return docs.map((doc) => doc.slug).filter((slug): slug is string => typeof slug === 'string')
}

async function questIds(req: PayloadRequest, where: Where): Promise<number[]> {
  const { docs } = await req.payload.find({
    collection: 'quests',
    where,
    select: {},
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return docs.map((doc) => doc.id)
}

/** Las misiones que tienen alguna de estas de requisito (quests.prerequisites). */
const questsRequiring = (req: PayloadRequest, quests: number[]) =>
  questIds(req, { prerequisites: { in: quests } })

/**
 * Las misiones justo antes de estas en su logro de DofusDB: su guía enseña la de estas en
 * «Siguiente misión» (findNextQuest busca la posición siguiente con el mismo dofusId).
 */
async function questsBefore(req: PayloadRequest, quests: number[]): Promise<number[]> {
  const { docs } = await req.payload.find({
    collection: 'quests',
    where: { id: { in: quests } },
    select: { achievement: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const previous = docs.flatMap(({ achievement }): Where[] =>
    achievement?.dofusId != null && achievement.position != null && achievement.position > 1
      ? [
          {
            and: [
              { 'achievement.dofusId': { equals: achievement.dofusId } } as Where,
              { 'achievement.position': { equals: achievement.position - 1 } } as Where,
            ],
          },
        ]
      : [],
  )
  return previous.length ? questIds(req, { or: previous }) : []
}

/** Las misiones que van en la misma fila de un logro que alguna de estas. */
async function questsInSameRow(req: PayloadRequest, quests: number[]): Promise<number[]> {
  const { docs } = await req.payload.find({
    collection: 'achievement-pages',
    where: { 'quests.quests': { in: quests } },
    // Sin select: con él, Payload no trae las misiones de dentro del array quests.
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const rows = (docs as unknown as Row[]).flatMap(
    (page) => (page.quests ?? []) as { quests?: unknown[] | null }[],
  )
  return rows
    .map((row) => ids(row.quests ?? []))
    .filter((row) => row.some((id) => quests.includes(id)))
    .flat()
    .filter((id) => !quests.includes(id))
}

/** Las páginas que enseñan una guía de misión: la guía, por sus misiones (antes y después). */
export async function pagesShowingGuide(
  req: PayloadRequest,
  quests: number[],
  guides: number[],
): Promise<Shown> {
  if (quests.length === 0 && guides.length === 0) return { guides: [], achievements: [] }
  const [requiring, before, together] = quests.length
    ? await Promise.all([
        questsRequiring(req, quests),
        questsBefore(req, quests),
        questsInSameRow(req, quests),
      ])
    : [[], [], []]
  const linking = [...new Set([...requiring, ...before, ...together])]
  const achievementWhere: Where[] = [
    ...(quests.length || requiring.length
      ? [{ 'quests.quests': { in: [...new Set([...quests, ...requiring])] } }]
      : []),
    ...(guides.length ? [{ 'prerequisites.guide': { in: guides } }] : []),
  ]
  const [guideSlugs, achievementSlugs] = await Promise.all([
    linking.length ? slugs(req, 'quest-guides', { quest: { in: linking } }) : [],
    achievementWhere.length ? slugs(req, 'achievement-pages', { or: achievementWhere }) : [],
  ])
  return { guides: guideSlugs, achievements: achievementSlugs }
}

/** Las páginas que enseñan una página de logro: las guías de sus misiones y su metalogro. */
export async function pagesShowingAchievementPage(
  req: PayloadRequest,
  rows: Row[],
): Promise<Shown> {
  const quests = achievementQuestIds(rows)
  const groups = ids(rows.map((row) => row.group))
  const [guideSlugs, achievementSlugs] = await Promise.all([
    quests.length ? slugs(req, 'quest-guides', { quest: { in: quests } }) : [],
    groups.length ? slugs(req, 'achievement-pages', { group: { in: groups } }) : [],
  ])
  return { guides: guideSlugs, achievements: achievementSlugs }
}

/** Las páginas que enseñan un metalogro: sus páginas de logro y las guías de sus misiones. */
export async function pagesShowingGroup(req: PayloadRequest, group: number): Promise<Shown> {
  const { docs } = await req.payload.find({
    collection: 'achievement-pages',
    where: { group: { equals: group } },
    // Sin select: con él, Payload no trae las misiones de dentro del array quests.
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const quests = achievementQuestIds(docs as unknown as Row[])
  return {
    achievements: docs
      .map((doc) => doc.slug)
      .filter((slug): slug is string => typeof slug === 'string'),
    guides: quests.length ? await slugs(req, 'quest-guides', { quest: { in: quests } }) : [],
  }
}
