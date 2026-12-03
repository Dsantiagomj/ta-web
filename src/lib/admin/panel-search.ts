import { adminCreateHref } from './dashboard'
import { navStrings, searchStrings } from './nav-strings'
import { NAV_GUIDE_PATH, type NavIconName } from './panel-nav'

// S2: «Buscar en el panel». El servidor lee como la cuenta del panel (overrideAccess: false),
// así que solo devuelve lo que esa cuenta puede leer. El navegador solo pinta el JSON:
// cada resultado ya trae su título, su segunda línea, su icono y su dirección.
//
// La base no compara sin tildes, así que se leen todos los títulos de cada colección (sin
// más campos) y se filtran aquí: Torre escribe «mision» y encuentra «Misión».
// Este módulo no importa Payload: el navegador usa sus funciones puras (normalizar, tipos) y
// la lectura de la base está en src/endpoints/panel-search.ts.

export type PanelSearchResult = {
  id: string
  label: string
  detail: string
  href: string
  icon: NavIconName
}

export type PanelSearchGroup = { id: string; label: string; results: PanelSearchResult[] }

export type PanelSearchResponse = { query: string; groups: PanelSearchGroup[] }

/** Cuántos resultados enseña cada grupo: es un atajo, no una lista. */
export const SEARCH_LIMITS = { perGroup: 5, create: 4, shortcuts: 8 } as const

/**
 * Cuántas misiones sin guía se buscan por nombre como mucho. Las colecciones se leen enteras:
 * un tope por colección dejaba fuera las guías que caían después por orden alfabético (hay más
 * de mil), y sus misiones salían como «Misiones sin guía».
 */
export const UNGUIDED_CAP = 1000

/** Las colecciones donde se busca, en el orden de los grupos. */
export const SEARCHED = [
  { slug: 'achievement-pages', icon: 'trophy', state: true },
  { slug: 'quest-guides', icon: 'scroll', state: false },
  { slug: 'achievement-groups', icon: 'layers', state: true },
  { slug: 'dofus-guides', icon: 'egg', state: true },
  { slug: 'checklists', icon: 'check', state: true },
  { slug: 'pages', icon: 'file', state: true },
  { slug: 'class-pages', icon: 'file', state: true },
  { slug: 'dungeon-pages', icon: 'door', state: true },
] as const satisfies readonly { slug: string; icon: string; state: boolean }[]

export type SearchedSlug = (typeof SEARCHED)[number]['slug']

/** Los grupos de resultados, en el orden en que salen. */
export const GROUP_ORDER = [
  ...SEARCHED.map((entry) => entry.slug),
  'unguided',
  'create',
  'go',
] as const

/** Sin tildes ni mayúsculas, para comparar lo que escribe Torre con lo que hay. */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** Las palabras de una búsqueda, normalizadas. */
export function searchWords(query: string): string[] {
  return normalizeSearch(query).split(/\s+/).filter(Boolean)
}

/** Si cada palabra está en alguno de los textos. Sin palabras no coincide nada. */
export function matchesWords(words: string[], texts: (string | null | undefined)[]): boolean {
  if (words.length === 0) return false
  const haystack = normalizeSearch(texts.filter(Boolean).join(' '))
  return words.every((word) => haystack.includes(word))
}

export type Tagged = PanelSearchResult & { group: string }

/** Junta los resultados por grupo, en el orden fijo, con un límite y sin grupos vacíos. */
export function groupSearchResults(
  results: Tagged[],
  limit: number,
  limits: Partial<Record<string, number>> = {},
): PanelSearchGroup[] {
  return GROUP_ORDER.flatMap((id) => {
    const items = results.filter((item) => item.group === id)
    if (items.length === 0) return []
    return [
      {
        id,
        label: searchStrings.groups[id],
        results: items.slice(0, limits[id] ?? limit).map(({ group: _group, ...rest }) => rest),
      },
    ]
  })
}

/** Los atajos de «Crear», en el orden en que Torre crea: primero las guías. */
const CREATABLE: SearchedSlug[] = [
  'quest-guides',
  'achievement-pages',
  'achievement-groups',
  'dofus-guides',
  'checklists',
  'pages',
  'class-pages',
  'dungeon-pages',
]

/** Los atajos de «Crear»: la vista de crear de cada colección que la cuenta puede crear. */
export function createShortcuts(
  adminRoute: string,
  words: string[],
  canCreate: (slug: string) => boolean,
): PanelSearchResult[] {
  return CREATABLE.filter(canCreate)
    .map((slug) => ({
      id: `create-${slug}`,
      label: searchStrings.create[slug] ?? slug,
      detail: '',
      href: adminCreateHref(adminRoute, slug),
      icon: 'plus' as const,
    }))
    .filter(
      (item) =>
        words.length === 0 || matchesWords(words, [item.label, searchStrings.groups.create]),
    )
}

/** Un atajo a la guía del panel: «Ir a». */
export function goShortcuts(adminRoute: string, words: string[]): PanelSearchResult[] {
  const item: PanelSearchResult = {
    id: 'go-guide',
    label: navStrings.guide,
    detail: searchStrings.guideDetail,
    href: `${adminRoute}${NAV_GUIDE_PATH}`,
    icon: 'book',
  }
  return words.length === 0 ||
    matchesWords(words, [item.label, item.detail, searchStrings.groups.go])
    ? [item]
    : []
}

/** La segunda línea de un logro, una guía o una página: borrador, en preparación o publicada. */
export function describeState(doc: Record<string, unknown>): string {
  if (doc._status === 'draft') return searchStrings.state.draft
  return doc.state === 'preparing' ? searchStrings.state.preparing : searchStrings.state.published
}

export type AchievementRows = { id: number; name: string; rows: { questIds: number[] }[] }

export type UnguidedQuest = {
  questId: number
  achievementId: number
  achievement: string
  /** La posición de la fila del logro donde sale la misión (1 es la primera). */
  step: number
}

/**
 * Las misiones de las filas de los logros que ninguna guía tiene, cada una una vez (con el
 * primer logro donde sale), en el orden de los logros.
 */
export function unguidedQuests(pages: AchievementRows[], guided: Set<number>): UnguidedQuest[] {
  const seen = new Set<number>()
  const found: UnguidedQuest[] = []
  for (const page of pages) {
    page.rows.forEach((row, index) => {
      for (const questId of row.questIds) {
        if (guided.has(questId) || seen.has(questId)) continue
        seen.add(questId)
        found.push({ questId, achievementId: page.id, achievement: page.name, step: index + 1 })
      }
    })
  }
  return found
}
