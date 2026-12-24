// Qué cambia en el cuerpo de una página legal, sin base de datos: localiza cada pieza por su
// apartado, comprueba que es la publicada y calcula el cuerpo nuevo.
import { createHash, randomBytes } from 'node:crypto'

import type { Insertion, LegalPage } from './types'

/** Un nodo del texto enriquecido (Lexical): solo lo que se lee aquí. */
interface TextNode {
  type?: string
  text?: string
  children?: TextNode[]
}

export interface RichTextBlock {
  kind: 'richText'
  id: string | number
  /** El identificador del bloque en la página: las versiones guardan el mismo. */
  uuid: string | null
  order: number
  name: string | null
  content: { root: TextNode } | null
}

export interface TableRow {
  uuid: string
  cells: { uuid: string; text: string | null }[]
}

export interface TableBlock {
  kind: 'table'
  id: string | number
  uuid: string | null
  order: number
  name: string | null
  title: string | null
  rowHeaders: boolean | null
  columns: { uuid: string; header: string | null; align: string | null }[]
  rows: TableRow[]
}

/** Los bloques de texto y las tablas de una página, en su orden. */
export type Body = (RichTextBlock | TableBlock)[]

/** La fecha que lleva la página publicada, si se sabe, y la que llevará. */
export interface PageDates {
  published?: string
  today: string
}

export type Plan =
  | { status: 'pending'; body: Body }
  /** Los textos nuevos ya están. */
  | { status: 'done' }
  /** Qué impide cambiarla, para el registro. */
  | { status: 'changed'; problems: string[] }

const DATE_LINE = 'Última actualización'
const NEW_DATE_LINE = new RegExp(`^${DATE_LINE}: \\d{1,2} de \\p{L}+ de \\d{4}$`, 'u')

const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()
const plain = (node: TextNode): string =>
  node.type === 'linebreak' ? ' ' : (node.text ?? (node.children ?? []).map(plain).join(''))
const textNodes = (node: TextNode): TextNode[] =>
  node.text === undefined ? (node.children ?? []).flatMap(textNodes) : [node]

/** La huella de una tabla: sus encabezados y sus filas, sin contar los espacios de más. */
export function tableHash(rows: readonly (readonly (string | null)[])[]): string {
  return createHash('sha256')
    .update(JSON.stringify(rows.map((row) => row.map(clean))))
    .digest('hex')
}
const hashOf = ({ columns, rows }: TableBlock) =>
  tableHash([
    columns.map(({ header }) => header),
    ...rows.map(({ cells }) => cells.map((cell) => cell.text)),
  ])

/** Un id como los que pone Payload a los bloques y las filas. */
const newId = () => randomBytes(12).toString('hex')

/** «23 de diciembre de 2026», en la hora de Colombia. */
export function colombiaDate(now: Date): string {
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(now)
}

/** Lo que se añade, como lo guarda el editor del panel. */
function newNodes({ heading, paragraphs }: Insertion): TextNode[] {
  const block = (type: object, texts: Insertion['paragraphs'][number]) => ({
    children: texts.map((text) => ({
      detail: 0,
      format: typeof text === 'string' ? 0 : 1,
      mode: 'normal',
      style: '',
      text: typeof text === 'string' ? text : text.bold,
      type: 'text',
      version: 1,
    })),
    direction: null,
    format: '',
    indent: 0,
    version: 1,
    ...type,
  })
  return [
    ...(heading === undefined ? [] : [block({ type: 'heading', tag: 'h3' }, [heading])]),
    ...paragraphs.map((texts) => block({ type: 'paragraph', textFormat: 0, textStyle: '' }, texts)),
  ]
}

/** El cuerpo con los textos aprobados, o por qué no se puede cambiar. */
export function planPage(current: Body, page: LegalPage, { published, today }: PageDates): Plan {
  const body = structuredClone(current)
  const problems: string[] = []
  const pending: string[] = []
  const done: string[] = []

  const paragraphs: { section: string; node: TextNode }[] = []
  const tables: { section: string; table: TableBlock }[] = []
  const sections = new Set<string>()
  /** Todo lo de la página seguido; una tabla, sin texto. */
  const flow: { text: string; node?: TextNode; siblings: TextNode[] }[] = []
  let section = ''
  for (const block of body) {
    if (block.kind === 'table') {
      tables.push({ section, table: block })
      flow.push({ text: '', siblings: [] })
    } else {
      const siblings = block.content?.root.children ?? []
      for (const node of siblings) {
        flow.push({ text: clean(plain(node)), node, siblings })
        if (node.type === 'heading') sections.add((section = clean(plain(node))))
        else if (node.type === 'paragraph') paragraphs.push({ section, node })
      }
    }
  }

  const replaceIn = (node: TextNode, find: string, replace: string): boolean => {
    const holders = textNodes(node).filter((child) => child.text!.includes(find))
    if (holders.length !== 1) return false
    holders[0]!.text = holders[0]!.text!.replace(find, () => replace)
    return true
  }

  /** Apunta cómo está una pieza: con lo publicado, con lo nuevo o con otra cosa, y cuál. */
  const note = (piece: string, state: 'old' | 'new' | { problem: string }) => {
    if (state === 'old') pending.push(piece)
    else if (state === 'new') done.push(piece)
    else if (!problems.includes(state.problem)) problems.push(state.problem)
  }
  /** Lo que falla en un apartado: que no está, o lo que se diga de su pieza. */
  const inSection = (name: string, problem: string) => ({
    problem: sections.has(name) ? problem : `no está el apartado «${name}»`,
  })

  for (const change of page.paragraphs) {
    const find = (text: string) =>
      paragraphs.filter(
        ({ section: at, node }) => at === change.section && clean(plain(node)) === text,
      )
    const old = find(change.before)
    const replaced = old.length === 1 && replaceIn(old[0]!.node, change.find, change.replace)
    const isNew = find(change.before.replace(change.find, change.replace)).length === 1
    const other = inSection(
      change.section,
      `en «${change.section}» no está el párrafo que se publicó`,
    )
    note(`el párrafo de «${change.section}»`, replaced ? 'old' : isNew ? 'new' : other)
  }

  for (const change of page.tables) {
    const found = tables.filter((entry) => entry.section === change.section)
    const table = found.length === 1 ? found[0]!.table : null
    const hash = table && hashOf(table)
    const isOld = hash === change.before
    if (table && isOld) {
      // Las columnas no cambian: solo las filas.
      table.rows = change.after.slice(1).map((cells) => ({
        uuid: newId(),
        cells: cells.map((text) => ({ uuid: newId(), text })),
      }))
    }
    const isNew = hash === tableHash(change.after)
    const other = inSection(
      change.section,
      found.length === 0
        ? `no hay ninguna tabla en «${change.section}»`
        : found.length > 1
          ? `hay ${found.length} tablas en «${change.section}» y se esperaba una`
          : `la tabla de «${change.section}» no es la que se publicó`,
    )
    note(`la tabla de «${change.section}»`, isOld ? 'old' : isNew ? 'new' : other)
  }

  const added: (() => void)[] = []
  for (const change of page.insertions ?? []) {
    const nodes = newNodes(change)
    const texts = nodes.map((node) => clean(plain(node)))
    const at = flow.findIndex(
      ({ node, text }) => node?.type === 'heading' && text === change.before,
    )
    const isNew =
      at >= texts.length && texts.every((text, i) => flow[at - texts.length + i]!.text === text)
    const isOld =
      at > 0 &&
      flow[at - 1]!.text === change.after &&
      !flow.some(({ text }) => texts.includes(text))
    if (isOld) {
      const { node, siblings } = flow[at]!
      added.push(() => siblings.splice(siblings.indexOf(node!), 0, ...nodes))
    }
    const other = inSection(
      change.before,
      `delante de «${change.before}» no está lo que se publicó`,
    )
    note(`lo nuevo delante de «${change.before}»`, isOld ? 'old' : isNew ? 'new' : other)
  }

  const dates = paragraphs.filter(({ node }) => clean(plain(node)).startsWith(DATE_LINE))
  const dateLine = dates.length === 1 ? clean(plain(dates[0]!.node)) : ''
  const datePiece = `la línea «${DATE_LINE}»`
  const otherDate = {
    problem: dates.length === 0 ? `no está ${datePiece}` : `${datePiece} no es la que se publicó`,
  }
  const date = dateLine.slice(DATE_LINE.length + 2)
  // Sin una fecha publicada vale cualquiera: el resto de la página dice si los textos ya están.
  if (NEW_DATE_LINE.test(dateLine) && (published === undefined || date === published)) {
    // Con todo lo demás ya nuevo, es que salió el mismo día que lo anterior.
    const isDone = done.length > 0 && pending.length === 0 && problems.length === 0
    const replaced = isDone || replaceIn(dates[0]!.node, date, today)
    note(datePiece, isDone ? 'new' : replaced ? 'old' : otherDate)
  } else note(datePiece, NEW_DATE_LINE.test(dateLine) ? 'new' : otherDate)

  // Una fecha distinta explica casi siempre lo demás: es otra versión de la página.
  const otherVersion = published !== undefined && date !== published
  if (problems.length > 0 && NEW_DATE_LINE.test(dateLine) && otherVersion) {
    problems.push(`su fecha es «${date}»`)
  }

  if (problems.length === 0 && pending.length > 0 && done.length > 0) {
    // Unas piezas nuevas y otras viejas: alguien la está cambiando a mano.
    problems.push(`está a medias: ya es nueva ${done.join(', ')}; falta ${pending.join(', ')}`)
  }
  if (problems.length > 0) return { status: 'changed', problems }
  for (const add of added) add()
  return pending.length > 0 ? { status: 'pending', body } : { status: 'done' }
}
