import type { PayloadRequest, Where } from 'payload'

import { cityGuideSlugs, cityQuests } from '../lib/achievements/cities'

import type { Row } from './public-change'

// Qué páginas enseñan un documento que cambió (AGENTS.md, Revalidate on publish): la búsqueda
// inversa de lo que leen las páginas, para caducar solo esas. Cada función sigue a una lectura
// concreta; si una lectura empieza a enseñar otra cosa, su búsqueda tiene que seguirla.
//
// - Una guía de misión sale en la página de logro de su misión (su tarjeta y sus
//   «Necesitarás», src/lib/achievements/queries.ts), en la de los logros cuyas misiones la tienen
//   de requisito, en la guía de la misión anterior (la tarjeta «Siguiente misión»,
//   findNextQuest) y en las guías cuyas misiones la tienen de requisito (el enlace,
//   findPublishedGuideLinks), en las guías de las otras misiones de su logro (la cadena del final,
//   findGuideAchievement, y si una sola explica todas las de su fila, readSharedQuests), en las páginas de logro que la enlazan en sus requisitos y en las de alineamiento, que solo la nombran en su texto
//   (withCityQuests).
// - Una página de logro sale en las guías de sus misiones (las migas y «Misión 2 de 3»,
//   findGuideAchievement), en las guías que cierran los otros logros de su metalogro («El siguiente»,
//   findNextAchievement) y en todas las páginas de ese metalogro (la lista del grupo).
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

/** Las misiones que van en el mismo logro que alguna de estas. */
async function questsInSameAchievement(req: PayloadRequest, quests: number[]): Promise<number[]> {
  const { docs } = await req.payload.find({
    collection: 'achievement-pages',
    where: { 'quests.quests': { in: quests } },
    // Sin select: con él, Payload no trae las misiones de dentro del array quests.
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return achievementQuestIds(docs as unknown as Row[]).filter((id) => !quests.includes(id))
}

/** Las misiones de la última fila de cada logro de estos metalogros: su guía cierra el logro. */
async function closingQuests(req: PayloadRequest, groups: number[]): Promise<number[]> {
  if (groups.length === 0) return []
  const { docs } = await req.payload.find({
    collection: 'achievement-pages',
    where: { group: { in: groups } },
    // Sin select: con él, Payload no trae las misiones de dentro del array quests.
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return achievementQuestIds(
    (docs as unknown as Row[]).map((page) => ({
      quests: ((page.quests ?? []) as Row[]).slice(-1),
    })),
  )
}

/** Las páginas de alineamiento que nombran alguna de estas guías en el texto de Torre. */
async function cityPages(req: PayloadRequest, guides: unknown[]): Promise<string[]> {
  const { docs } = await req.payload.find({
    collection: 'achievement-pages',
    where: { 'quests.id': { exists: false } },
    select: { slug: true, intro: true, outro: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return docs.flatMap(({ slug, intro, outro }) => {
    const named = cityGuideSlugs(cityQuests([intro, outro] as Parameters<typeof cityQuests>[0]))
    return slug && named.some((one) => guides.includes(one)) ? [slug] : []
  })
}

/**
 * Las páginas que enseñan una guía de misión: por sus misiones y por su dirección (antes y después).
 */
export async function pagesShowingGuide(
  req: PayloadRequest,
  quests: number[],
  guides: number[],
  own: unknown[] = [],
): Promise<Shown> {
  if (quests.length === 0 && guides.length === 0 && own.length === 0)
    return { guides: [], achievements: [] }
  const [requiring, before, together] = quests.length
    ? await Promise.all([
        questsRequiring(req, quests),
        questsBefore(req, quests),
        questsInSameAchievement(req, quests),
      ])
    : [[], [], []]
  const linking = [...new Set([...requiring, ...before, ...together])]
  const achievementWhere: Where[] = [
    ...(quests.length || requiring.length
      ? [{ 'quests.quests': { in: [...new Set([...quests, ...requiring])] } }]
      : []),
    ...(guides.length ? [{ 'prerequisites.guide': { in: guides } }] : []),
  ]
  const [guideSlugs, achievementSlugs, named] = await Promise.all([
    linking.length ? slugs(req, 'quest-guides', { quest: { in: linking } }) : [],
    achievementWhere.length ? slugs(req, 'achievement-pages', { or: achievementWhere }) : [],
    own.length ? cityPages(req, own) : [],
  ])
  return { guides: guideSlugs, achievements: [...new Set([...achievementSlugs, ...named])] }
}

/**
 * Las páginas que enseñan una página de logro: las guías de sus misiones, las que cierran los
 * otros logros de su metalogro y las páginas de ese metalogro.
 */
export async function pagesShowingAchievementPage(
  req: PayloadRequest,
  rows: Row[],
): Promise<Shown> {
  const groups = ids(rows.map((row) => row.group))
  const quests = [...new Set([...achievementQuestIds(rows), ...(await closingQuests(req, groups))])]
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
