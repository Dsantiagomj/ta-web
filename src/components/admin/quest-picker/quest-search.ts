// La búsqueda de misiones de DofusDB del selector (QuestPicker): la consulta a la API REST de
// Payload y lo que enseña cada fila. Puro: sin red ni React.
import { achievementStrings } from '@/lib/achievements/strings'

const t = achievementStrings.editor.picker

/** Lo que el selector pide de cada misión (`select`): nada más. */
export interface QuestDocLite {
  id: number
  dofusId?: number | null
  name?: string | null
  levelMin?: number | null
  levelMax?: number | null
  zone?: string | null
  achievement?: { name?: string | null } | null
  correction?: { name?: string | null; level?: number | null } | null
}

export interface QuestOption {
  id: number
  dofusId: number
  name: string
  /** «Nivel 40 · Astrub · logro El monárquico». */
  detail: string
  /** Ya está en el logro: se ve, pero no se elige. */
  disabled: boolean
}

/** Sin tildes ni mayúsculas: «Misión» y «mision» son lo mismo para quien busca. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Si el nombre contiene todas las palabras de la búsqueda, en cualquier orden. */
export function matchesQuery(name: string, query: string): boolean {
  const haystack = normalizeText(name)
  return normalizeText(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

/** Dónde empieza y acaba en el nombre la primera palabra de la búsqueda, para marcarla. */
export function matchRange(name: string, query: string): [number, number] | null {
  const word = normalizeText(query).split(/\s+/).find(Boolean)
  if (!word) return null
  const start = normalizeText(name).indexOf(word)
  return start < 0 ? null : [start, start + word.length]
}

/**
 * Lo que se manda al servidor: `like` no distingue mayúsculas pero sí tildes, así que cada
 * vocal y la eñe pasan a «_» (una letra cualquiera). Devuelve de más; matchesQuery afina.
 */
export function searchPattern(query: string): string {
  return normalizeText(query)
    .replace(/[%_]/g, '')
    .trim()
    .replace(/[aeiounñ]/g, '_')
}

interface QuestsQuery {
  query: string
  locale?: string
  limit?: number
}

const SELECT = [
  'name',
  'dofusId',
  'levelMin',
  'levelMax',
  'zone',
  'achievement][name',
  'correction][name',
  'correction][level',
]

function withSelect(params: URLSearchParams): string {
  for (const key of SELECT) params.set(`select[${key}]`, 'true')
  return params.toString()
}

/** La consulta a /api/quests: por nombre (el del juego y el que corrigió Torre) y solo los campos de la lista. */
export function buildQuestsQuery({ query, locale, limit = 40 }: QuestsQuery): string {
  const params = new URLSearchParams({ depth: '0', limit: String(limit), sort: 'name' })
  const pattern = searchPattern(query)
  if (pattern) {
    params.set('where[or][0][name][like]', pattern)
    params.set('where[or][1][correction.name][like]', pattern)
  }
  if (locale) params.set('locale', locale)
  return withSelect(params)
}

/** La consulta a /api/quests de unas misiones por su id, con los mismos campos. */
export function buildQuestsByIdQuery(ids: number[], locale?: string): string {
  const params = new URLSearchParams({
    depth: '0',
    limit: String(ids.length),
    'where[id][in]': ids.join(','),
  })
  if (locale) params.set('locale', locale)
  return withSelect(params)
}

/** La consulta a /api/quest-guides: las guías de esas misiones, con el borrador más reciente. */
export function buildGuidesQuery(questIds: number[]): string {
  const params = new URLSearchParams({
    depth: '0',
    draft: 'true',
    limit: '100',
    'where[quest][in]': questIds.join(','),
  })
  params.set('select[quest]', 'true')
  params.set('select[_status]', 'true')
  return params.toString()
}

/** El nivel de la misión: el que corrigió Torre, o el de DofusDB (un rango si cambia). */
export function questLevelText(doc: QuestDocLite): string {
  const level = doc.correction?.level
  if (level != null) return t.level(level)
  const { levelMin: min, levelMax: max } = doc
  if (min == null) return ''
  return max == null || max === min ? t.level(min) : t.levels(min, max)
}

export function toQuestOption(doc: QuestDocLite, excluded: ReadonlySet<number>): QuestOption {
  const achievement = doc.achievement?.name?.trim()
  return {
    id: doc.id,
    dofusId: doc.dofusId ?? 0,
    name: doc.correction?.name?.trim() || doc.name?.trim() || `#${doc.dofusId ?? doc.id}`,
    detail: t.detail(
      questLevelText(doc),
      doc.zone?.trim() ?? '',
      achievement ? t.achievement(achievement) : t.none,
    ),
    disabled: excluded.has(doc.id),
  }
}

/** La fila activa tras una flecha: salta las que no se pueden elegir y no da la vuelta. */
export function moveActive(options: QuestOption[], current: number, delta: 1 | -1): number {
  const pickable = options.flatMap((option, index) => (option.disabled ? [] : [index]))
  if (pickable.length === 0) return -1
  if (current < 0) return pickable[0]!
  const next =
    delta > 0
      ? pickable.find((index) => index > current)
      : [...pickable].reverse().find((index) => index < current)
  return next ?? current
}
