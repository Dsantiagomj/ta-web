// Los números de las misiones de alineamiento. En Squarespace, /metalogro-alineamiento
// numeraba las 100 misiones de cada bando (Bonta y Brakmar) y los jugadores las buscan por ese
// número. Esa página es hoy /metalogros#alineamiento, que solo lista los logros, y cada página
// de grado lleva sus diez misiones de cada bando en una lista con viñetas que empieza por
// «Brakmar:» o «Bonta:». Aquí, el título sale de la lista y las misiones vuelven a llevar su
// número de entonces. Lo demás de la página no se toca.
import type { Payload } from 'payload'

import type { LexicalState } from '../import/rich-text'

/**
 * El número de la primera misión de cada página de grado, el mismo en los dos bandos:
 * comprobado contra /metalogro-alineamiento del rastreo de 2026-12-01.
 */
export const ALIGNMENT_FIRST_NUMBER: Readonly<Record<string, number>> = {
  'en-guardia': 1,
  'de-cabo-acabo': 11,
  'galones-son-amores': 21,
  'si-mi-coma-andante': 31,
  aspirador: 41,
  'teniente-pendiente': 51,
  'soy-el-capitan-de-la-nave-tengo-el-controool': 61,
  'comando-y-mando': 71,
  'coronel-miaumiabert': 81,
  'servicio-a-la-comunidad': 91,
}

/** Las misiones de cada bando en una página de grado. */
const QUESTS_PER_PAGE = 10

const NATION_LABEL = /^(Bonta|Brakmar):$/

interface Node {
  type: string
  children?: Node[]
  text?: string
  [key: string]: unknown
}

/** El título del bando si el elemento de la lista es solo «Bonta:» o «Brakmar:». */
function isNationLabel(item: Node | undefined): boolean {
  const children = item?.children ?? []
  return (
    children.length === 1 &&
    children[0].type === 'text' &&
    NATION_LABEL.test((children[0].text ?? '').trim())
  )
}

/** La lista con viñetas de un bando: su título y sus diez misiones. */
function isNationList(node: Node): boolean {
  const items = node.children ?? []
  return (
    node.type === 'list' &&
    node.tag === 'ul' &&
    items.length === QUESTS_PER_PAGE + 1 &&
    isNationLabel(items[0])
  )
}

/** El título como párrafo y las misiones en una lista numerada desde `first`. */
function numbered(list: Node, first: number): Node[] {
  const [label, ...quests] = list.children ?? []
  const paragraph: Node = {
    type: 'paragraph',
    format: label.format ?? '',
    indent: 0,
    version: 1,
    direction: label.direction ?? null,
    textFormat: 0,
    textStyle: '',
    children: label.children ?? [],
  }
  const ordered: Node = {
    ...list,
    tag: 'ol',
    listType: 'number',
    start: first,
    children: quests.map((quest, at) => ({ ...quest, value: first + at })),
  }
  return [paragraph, ordered]
}

/**
 * El texto con cada lista de bando numerada desde `first`, y cuántas cambió. Una lista ya
 * numerada no es de viñetas, así que una segunda pasada no cambia nada.
 */
export function numberAlignmentLists(
  state: LexicalState,
  first: number,
): { state: LexicalState; numbered: number } {
  const root = (state as unknown as { root: Node }).root
  let count = 0
  const children = (root.children ?? []).flatMap((node) => {
    if (!isNationList(node)) return [node]
    count += 1
    return numbered(node, first)
  })
  if (count === 0) return { state, numbered: 0 }
  return { state: { ...state, root: { ...root, children } } as LexicalState, numbered: count }
}

const FIELDS = ['intro', 'outro'] as const

type PageState = 'published' | 'pending-draft' | 'draft'

export interface AlignmentPageFix {
  slug: string
  first: number
  /** Cuántas listas numera; 0 si ya estaba o no tiene la forma esperada. */
  lists: number
  state: PageState
}

export interface AlignmentNumbersResult {
  pages: AlignmentPageFix[]
  /** Slugs de ALIGNMENT_FIRST_NUMBER sin página. */
  missing: string[]
  applied: number
}

interface PageDoc {
  id: number
  _status?: string | null
  intro?: LexicalState | null
  outro?: LexicalState | null
}

async function findPage(payload: Payload, slug: string, draft: boolean) {
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    draft,
    select: { intro: true, outro: true, _status: true },
    overrideAccess: true,
  })
  return docs[0] as unknown as PageDoc | undefined
}

/**
 * Numera las listas de bando de las páginas de grado. Sin `apply` solo informa. Lo publicado
 * se vuelve a publicar; con un borrador pendiente se cambia el borrador (lo publicado cambia
 * cuando Torre lo publique); lo nunca publicado se deja.
 */
export async function fixAlignmentNumbers(
  payload: Payload,
  options: { apply: boolean },
): Promise<AlignmentNumbersResult> {
  const result: AlignmentNumbersResult = { pages: [], missing: [], applied: 0 }
  for (const [slug, first] of Object.entries(ALIGNMENT_FIRST_NUMBER)) {
    const latest = await findPage(payload, slug, true)
    if (!latest) {
      result.missing.push(slug)
      continue
    }
    const live = await findPage(payload, slug, false)
    const state: PageState =
      latest._status === 'published'
        ? 'published'
        : live?._status === 'published'
          ? 'pending-draft'
          : 'draft'
    const data: Partial<Record<(typeof FIELDS)[number], LexicalState>> = {}
    let lists = 0
    for (const field of FIELDS) {
      const value = latest[field]
      if (!value) continue
      const fixed = numberAlignmentLists(value, first)
      if (fixed.numbered === 0) continue
      data[field] = fixed.state
      lists += fixed.numbered
    }
    result.pages.push({ slug, first, lists, state })
    if (!options.apply || lists === 0 || state === 'draft') continue
    const publish = state === 'published'
    await payload.update({
      collection: 'achievement-pages',
      id: latest.id,
      data: { ...data, ...(publish && { _status: 'published' as const }) },
      draft: !publish,
      depth: 0,
      overrideAccess: true,
    })
    result.applied += 1
  }
  return result
}

const STATE_NOTE: Record<PageState, string> = {
  published: 'publicada',
  'pending-draft': 'con borrador pendiente: cambia el borrador',
  draft: 'borrador sin publicar: se deja',
}

/** El informe para la consola. */
export function alignmentNumbersReport(result: AlignmentNumbersResult, apply: boolean): string[] {
  const lines = result.pages.map(({ slug, first, lists, state }) =>
    lists === 0
      ? `${slug}: nada que numerar`
      : `${slug}: ${lists} listas desde el ${first} (${STATE_NOTE[state]})`,
  )
  for (const slug of result.missing) lines.push(`${slug}: no hay página con ese slug`)
  lines.push(
    apply ? `Guardadas: ${result.applied} páginas.` : 'En seco: repite con --apply para guardar.',
  )
  return lines
}
