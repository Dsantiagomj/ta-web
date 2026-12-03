import { gameDataStrings } from './strings'

// Lo que la ficha de una misión de DofusDB calcula en el panel (S8): la consulta de «Dónde se
// usa» y su resultado, y lo que dice DofusDB bajo cada campo de la corrección. Sin React ni red,
// para probarlo aparte.

export type UsageCollection = 'checklists' | 'quest-guides' | 'achievement-pages'

export interface UsageSource {
  collection: UsageCollection
  /** El campo que da el nombre del documento en el panel. */
  titleField: 'name' | 'title'
  /** Los campos que guardan una misión de DofusDB (el id de la misión en cada uno). */
  paths: string[]
}

export const USAGE_SOURCES: UsageSource[] = [
  {
    collection: 'checklists',
    titleField: 'name',
    paths: [
      'steps.quests.quest',
      'steps.quests.alternatives',
      'steps.needs.quests',
      'completedBy.quest',
      'completedBy.by',
      'soulsQuest',
    ],
  },
  { collection: 'quest-guides', titleField: 'title', paths: ['quest'] },
  { collection: 'achievement-pages', titleField: 'name', paths: ['quests.quests'] },
]

/** Cuántos documentos se enseñan de cada tipo; el resto sale como «y N más». */
export const USAGE_CAP = 5

/** La consulta REST de Payload: los documentos que nombran la misión, borradores incluidos. */
export function buildUsageQuery(
  source: UsageSource,
  questId: number | string,
  locale?: string,
): string {
  const params = new URLSearchParams({
    depth: '0',
    draft: 'true',
    limit: String(USAGE_CAP),
    [`select[${source.titleField}]`]: 'true',
  })
  const id = String(questId)
  if (source.paths.length === 1) params.set(`where[${source.paths[0]}][equals]`, id)
  else source.paths.forEach((path, i) => params.set(`where[or][${i}][${path}][equals]`, id))
  if (locale) params.set('locale', locale)
  return params.toString()
}

export interface UsageItem {
  id: number | string
  title: string
  href: string
}

export interface UsageGroup {
  collection: UsageCollection
  total: number
  items: UsageItem[]
  /** Los que existen y no se enseñan. */
  more: number
}

/** De la respuesta de la API a lo que se pinta: título, enlace a su edición y los que faltan. */
export function shapeUsage(
  source: UsageSource,
  body: { docs?: Record<string, unknown>[]; totalDocs?: number },
  adminUrl: string,
): UsageGroup {
  const docs = Array.isArray(body?.docs) ? body.docs.slice(0, USAGE_CAP) : []
  const items = docs.map((doc) => {
    const raw = doc[source.titleField]
    const title = typeof raw === 'string' ? raw.trim() : ''
    return {
      id: doc.id as number | string,
      title: title || gameDataStrings.usage.untitled,
      href: `${adminUrl}/collections/${source.collection}/${doc.id}`,
    }
  })
  const total = typeof body?.totalDocs === 'number' ? body.totalDocs : items.length
  return { collection: source.collection, total, items, more: Math.max(0, total - items.length) }
}

interface QuestValues {
  name?: unknown
  levelMin?: unknown
  levelMax?: unknown
}

/** Lo que guarda DofusDB para un campo de la corrección, o null si no tiene nada. */
export function dofusSays(field: 'name' | 'level', values: QuestValues): string | null {
  if (field === 'name') {
    return typeof values.name === 'string' && values.name.trim() ? values.name.trim() : null
  }
  const min = typeof values.levelMin === 'number' ? values.levelMin : null
  const max = typeof values.levelMax === 'number' ? values.levelMax : null
  if (min === null) return null
  return max !== null && max !== min ? `${min} a ${max}` : String(min)
}
