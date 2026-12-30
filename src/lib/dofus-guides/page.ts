// De la guía de Dofus guardada a lo que pintan los componentes (DESIGN.md, Dofus guide
// page). Código puro, sin Payload ni React: la ruta carga los documentos y esto decide qué
// se enseña. Todo sale de la colección dofus-guides y de lo que enlaza: nada está escrito
// aquí, para que Torre lo cambie en el panel.

import type { GameItem, RewardItem } from '@/components/game/types'
import type { ImageAsset } from '@/components/ui/types'
import {
  buildBreadcrumb,
  linkCardTitles,
  type NoteItemDoc,
  guideQuestIds,
  isSharedRow,
  questCards,
  questRows,
  rowQuestIds,
  type BreadcrumbData,
  type GameQuestRow,
  type PageDoc,
  type SharedQuests,
  type QuestCard,
  type QuestDoc,
} from '@/lib/achievements/page'
import { withInlineTitleLinks } from '@/lib/site/rich-title-links'
import type { TitleLinks } from '@/lib/site/title-links'
import type { PageState } from '@/lib/achievements/strings'
import {
  foldRewardNotes,
  gameItem,
  guideContent,
  guideLevel,
  guideZone,
  linkRewardItems,
  rewardLineNames,
  type GuideContent,
  type GuideDoc,
  type RichTextState,
} from '@/lib/guides/page'
import { isDungeonNote, needKey, needNote } from '@/lib/guides/need-notes'
import { linkHref, type LinkFields } from '@/lib/guides/rich-links'
import { youtubeId } from '@/lib/guides/video'
import { corrected, hiddenByTorre, type Correction } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { isExternalHref } from '@/lib/site/external'
import { type LiveSlug, ownSitePath, resolveSiteLink } from '@/lib/site/site-links'
import type { Media } from '@/payload-types'

import { dofusEgg } from './egg'
import { siteOrWebHref } from './links'
import {
  COPIED_NEED_GROUPS,
  isNeedGroup,
  NEED_GROUPS,
  type NeedGroup,
  needGroupLabel,
} from './need-groups'
import { barStops, pathStops, type BarStop, type PathStop } from './path-view'
import { dofusPageStrings as s } from './strings'
import { dofusWork } from './work'

/** El índice de las guías de Dofus. */
export const DOFUS_INDEX_PATH = '/guias-dofus'

type Relation<T> = number | T | null | undefined
type MediaRef = Relation<Media>
/** Lo que Torre corrigió de un dato del juego (src/lib/game-data/correction.ts). */
type Corrected = { correction?: Correction | null }
type ItemRef = Relation<{ id: number; name?: string | null; image?: MediaRef } & Corrected>

export type NeedRowDoc =
  | {
      blockType: 'needItem'
      item?: ItemRef
      quantity: number
      name?: string | null
      note?: string | null
    }
  | { blockType: 'needNote'; text: RichTextState }

/** Una misión de la lista de un logro, como la escribe Torre: su texto y las guías que enlaza. */
export interface QuestRowDoc {
  title: string
  guides?: Relation<{ id: number }>[] | null
  note?: string | null
}

/**
 * Un logro de las partes. Con pageQuests en false, sus misiones son las de Torre (ownQuests),
 * aunque no haya ninguna; si no, las de su página de logro. link es el enlace de Torre al
 * logro: lleva a su web mientras la página del logro está En preparación.
 */
export interface AchievementRefDoc {
  achievement: Relation<{ id: number }>
  note?: string | null
  link?: string | null
  pageQuests?: boolean | null
  ownQuests?: QuestRowDoc[] | null
}

/** Una fila de una lista de misiones: una guía, o lo que Torre enlaza que no es una misión. */
export interface LooseQuestDoc {
  guide?: Relation<{ id: number }>
  /** El texto de Torre; sin él, el título de la guía. */
  title?: string | null
  /** Un enlace que no es una guía de misión («Logro: Cazadores cazados»). */
  link?: string | null
  note?: string | null
}

export type PartDoc =
  | ({ blockType: 'dofusAchievement' } & AchievementRefDoc)
  | { blockType: 'dofusMetalogro'; name: string; achievements?: AchievementRefDoc[] | null }
  | { blockType: 'dofusQuests'; title?: string | null; quests?: LooseQuestDoc[] | null }
  | {
      blockType: 'dofusQuest'
      guide: Relation<{ id: number }>
      title?: string | null
      note?: string | null
    }
  | { blockType: 'dofusNote'; text: RichTextState }

/** Una guía de Dofus con depth 2: su objeto Dofus con la imagen y sus objetos de Necesitarás. */
export interface DofusGuideDoc {
  id: number
  name: string
  slug: string
  state: PageState
  /** «Actualizado el» y el JSON-LD (src/lib/content-date/format.ts). */
  createdAt?: string
  contentUpdatedAt?: string | null
  level?: number | null
  tag?: 'primordial' | 'event' | null
  color?: string | null
  dofus?: ItemRef
  /** El huevo que subió Torre: gana a la imagen del objeto Dofus (dofusEgg). */
  egg?: MediaRef
  prerequisites?: RichTextState | null
  needs?: {
    title?: string | null
    note?: string | null
    groups?: { name?: string | null; subtitle?: string | null; rows?: NeedRowDoc[] | null }[] | null
  } | null
  rewards?: RichTextState | null
  intro?: RichTextState | null
  parts?: PartDoc[] | null
  /** Los bloques de las guías de misión (src/blocks), con imágenes y monstruos poblados. */
  body?: GuideDoc['body']
  outro?: RichTextState | null
  video?: string | null
  videoPoster?: MediaRef
  checklist?: { name?: string | null; url?: string | null } | null
}

/** Las misiones del logro en el juego: readDofusGuide no las trae (sharedQuests). */
type PageGameQuests = GameQuestRow[] | null

/** Una página de logro de las partes, con sus misiones pobladas. */
export type AchievementDoc = Pick<
  PageDoc,
  'id' | 'name' | 'slug' | 'state' | 'points' | 'quests'
> & {
  achievement?: Relation<{ icon?: MediaRef; quests?: PageGameQuests } & Corrected>
}

/** Una guía de misión publicada de las partes, con su misión poblada. */
export interface QuestGuideDoc {
  id: number
  slug: string
  title: string
  quest?: QuestDoc | null
}

/** De la guía de una misión previa: la misión y lo que Torre corrigió en su resumen. */
export interface PrerequisiteGuideDoc {
  quest?: (QuestDoc & { zone?: string | null }) | null
  summary?: { zone?: string | null; level?: number | null } | null
}

/** Un grupo de Necesitarás en la página: su nombre y sus partes (cada subtítulo y sus filas). */
export interface NeedGroupView {
  /** El grupo de la lista fija, o null en una guía migrada sin ordenar. */
  key: string | null
  name?: string
  parts: { subtitle?: string; rows: NeedRowView[] }[]
}

/** Un Dofus de la lista de todos, con sus cifras ya contadas. */
export interface DofusListDoc {
  id: number
  name: string
  slug: string
  state: PageState
  level?: number | null
  tag?: 'primordial' | 'event' | null
  color?: string | null
  aliases?: string | null
  egg?: MediaRef
  achievements: number
  quests: number
}

export interface DofusGuideData {
  guide: DofusGuideDoc
  /** Las páginas de logro de sus partes que el visitante puede ver, por ID. */
  achievements: Map<number, AchievementDoc>
  /** Las guías de misión de sus partes que el visitante puede ver, por ID. */
  questGuides: Map<number, QuestGuideDoc>
  /** La guía publicada de cada misión de esos logros, por ID de misión. */
  guideByQuest: Map<number, { slug: string }>
  /** Los PNJ que dan las misiones, por su ID de DofusDB, con sus renders. */
  givers: Map<number, { renderRight?: MediaRef } & Corrected>
  /**
   * Lo que se sabe del lugar donde empieza cada misión, por su ID de DofusDB: su paisaje, que es
   * el fondo de la página mientras se lee. Una caché anterior no lo trae.
   */
  questPlaces?: ReadonlyMap<number, { scene?: ImageAsset }>
  /** Las guías publicadas que enlaza Prerrequisitos, por su slug: quién da la misión y dónde. */
  prerequisiteGuides?: ReadonlyMap<string, PrerequisiteGuideDoc>
  /** Las misiones que un logro pide juntas (readSharedQuests). Una caché anterior no lo trae. */
  sharedQuests?: SharedQuests
  /** Todos los Dofus, en el orden de Torre: el anterior y el siguiente salen de aquí. */
  list: DofusListDoc[]
  /**
   * La imagen del jefe de la mazmorra que nombra cada nota que va como mazmorra, por su
   * clave (needKey): solo las casadas cuyo jefe tiene imagen (readDungeonBosses).
   */
  dungeonBosses: Map<string, MediaRef>
  /** La checklist de este Dofus publicada en la web, si la hay: la tarjeta lleva a ella. */
  checklist?: { slug: string }
  siteUrl: string
  /**
   * Los títulos de lo publicado: una fila de Torre sin enlace enlaza la página que se llama así
   * (src/lib/site/title-links.ts). Se añade al pintar, no viene de la caché.
   */
  titles?: TitleLinks
  /**
   * Los objetos del juego que nombran las líneas de Recompensas y las notas de Necesitarás
   * (readNoteItems con dofusRewardNames y dofusNeedNames, por needKey): cada una pasa a ser ese
   * objeto. Sin ellos, el texto de Torre sale tal cual.
   */
  noteItems?: ReadonlyMap<string, NoteItemDoc>
  /**
   * Lo que el sitio enseña en /<slug>: con ello los enlaces de Torre a su propia web pasan a
   * relativos (src/lib/site/site-links.ts). Sin él, se pintan como los escribió.
   */
  live?: LiveSlug
}

/** Lo que hace falta de DofusGuideData para sus partes (partViews): el índice no trae el resto. */
export type PartsData = Pick<
  DofusGuideData,
  'achievements' | 'questGuides' | 'guideByQuest' | 'givers' | 'sharedQuests' | 'live'
> & { guide: Pick<DofusGuideDoc, 'parts'> }

/**
 * Un enlace que Torre escribió, relativo si lleva a una página que el sitio sirve; null si no
 * lleva a nada (el nombre se pinta sin enlace).
 */
function ownLink(data: Pick<DofusGuideData, 'live'>, href: string): string | null {
  return data.live ? resolveSiteLink(href, data.live) : href
}

/**
 * Una fila de Necesitarás. Una nota que va como mazmorra (dungeon) lleva en su hueco el jefe
 * de la mazmorra que nombra (boss) o, si no nombra una sola, el icono de mazmorra; una de
 * Combates que no es mazmorra (combat), el icono de combate. quantity es el «3 x» con que
 * empieza la nota de Torre, que la ficha pinta aparte, en negrita; text sigue sin él.
 */
export type NeedRowView =
  /** `or`: la otra opción de la fila de encima («1 × Pandasahi o 1 × Pandaporo»). */
  | { kind: 'item'; item: GameItem; quantity: number; note?: string; or?: true }
  | {
      kind: 'note'
      text: RichTextState
      quantity?: number
      combat?: true
      dungeon?: true
      boss?: ImageAsset
    }

/**
 * Una fila de Prerrequisitos: un enlace solo a una página del sitio es una misión (su texto, sin
 * la negrita ni el punto final, con quien la da y «Misión de Cania, nivel 120»); con «Logro:»
 * delante, un logro; lo demás, la frase de Torre tal cual, con sus enlaces.
 */
export type PrerequisiteLine =
  | { kind: 'quest'; label: string; href: string; giver?: ImageAsset; meta?: string }
  | { kind: 'achievement'; label: string; href: string }
  | { kind: 'text'; text: RichTextState }

export interface AchievementPartView {
  name: string
  href?: string
  disabled: boolean
  icon?: ImageAsset
  note?: string
  quests: DofusQuestCard[]
}

/**
 * Una fila de una lista de misiones. links parte el texto de Torre cuando enlaza varias
 * guías («La fatalidad - El destino - La rivalidad»); kind 'link' es lo que Torre enlaza que no
 * es una misión: sin número ni «Sin guía todavía».
 */
export type DofusQuestCard = QuestCard & {
  note?: string
  links?: { text: string; href?: string }[]
  kind?: 'link'
}

export type PartView =
  | { kind: 'achievement'; achievement: AchievementPartView }
  | { kind: 'metalogro'; name: string; achievements: AchievementPartView[] }
  | { kind: 'quests'; title?: string; quests: DofusQuestCard[] }
  | { kind: 'quest'; quest: DofusQuestCard }
  | { kind: 'note'; text: RichTextState }

/** Un Dofus publicado de «¿Cuál sigue?», la fila de huevos del final. */
export interface DofusListItem {
  name: string
  href: string
  current: boolean
  egg?: ImageAsset
  /** El que viene después en el orden de Torre; tras el último, el primero. */
  next: boolean
  /** «40 misiones, nivel 180»; sin misiones, «Paso a paso, nivel 180». */
  meta: string
}

export interface DofusGuideView {
  title: string
  egg?: ImageAsset
  color?: string
  /** «40 misiones en 7 logros»; sin ellas, «Paso a paso». */
  work?: string
  /** «Nivel 180», y si es primordial o de evento. */
  level?: string
  prerequisites: PrerequisiteLine[]
  /** El texto de Recompensas de Torre, sin las líneas que ya son un objeto (rewardItems). */
  rewards: RichTextState | null
  /** Los objetos que nombran sus líneas de Recompensas, con icono, cantidad y enlace. */
  rewardItems: RewardItem[]
  intro: RichTextState | null
  outro: RichTextState | null
  /** El paso a paso, con los bloques de las guías de misión. */
  body: GuideContent
  needs: {
    title: string
    /** La nota de Torre sobre todo Necesitarás, encima de los grupos. */
    note?: string
    groups: NeedGroupView[]
  } | null
  /** El camino hasta el huevo, y las paradas de la barra. */
  stops: PathStop[]
  bar: BarStop[]
  /** La guía de la primera misión, adonde lleva «Empezar». */
  first?: string
  video: { id: string; title: string; poster?: ImageAsset } | null
  checklist: { name: string; href: string } | null
  eggs: DofusListItem[]
  breadcrumb: BreadcrumbData
}

function populated<T extends object>(value: Relation<T>): T | null {
  return value && typeof value === 'object' ? value : null
}

/** Un dato del juego con lo que Torre corrigió encima, o null si lo ocultó. */
function shown<T extends object>(value: Relation<T>): T | null {
  const doc = populated(value)
  return doc && !hiddenByTorre(doc) ? (corrected(doc as never) as T) : null
}

const relationId = (value: Relation<{ id: number }>) =>
  value == null ? null : typeof value === 'number' ? value : value.id

const image = (value: MediaRef) => mediaImageAsset(populated(value)) ?? undefined

/** «2 logros - 40 misiones - Nivel 180»: lo que no hay no se escribe. */
export function dofusMeta(counts: {
  achievements: number
  quests: number
  level?: number | null
}): string[] {
  return [
    ...(counts.achievements > 0 ? [s.achievements(counts.achievements)] : []),
    ...(counts.quests > 0 ? [s.quests(counts.quests)] : []),
    ...(counts.level ? [s.level(counts.level)] : []),
  ]
}

/** Torre escribió la lista de misiones del logro: salen las suyas, aunque no haya ninguna. */
export const hasOwnQuests = (ref: Pick<AchievementRefDoc, 'pageQuests'>) => ref.pageQuests === false

/**
 * La fila de la página del logro que se llama como una de Torre. «Misión de clase» enlaza la
 * página con la lista de todas, que no es una misión: las que valen están en la del logro.
 */
const rowNamed = <T>(rows: readonly T[], nameOf: (row: T) => string, title: string) => {
  const key = needKey(title)
  return key ? rows.find((row) => needKey(nameOf(row)) === key) : undefined
}

/** Una fila suelta que no es una misión, sino algo que Torre enlaza («Logro: …»). */
const isLinkRow = (row: LooseQuestDoc) =>
  relationId(row.guide ?? null) === null && Boolean(row.link)

/**
 * Los logros y las misiones de unas partes, para las cifras de la lista: un logro cuenta si
 * questsOf lo conoce (el visitante lo ve), con las misiones de Torre si las escribió o las de
 * su página; una guía de misión suelta, si guideVisible lo dice, y una fila de Torre sin guía
 * también, porque se pinta. Lo que no es una misión no cuenta.
 */
export function countParts(
  parts: readonly PartDoc[],
  questsOf: (achievementId: number) => number | null,
  guideVisible: (guideId: number) => boolean = () => true,
): { achievements: number; quests: number } {
  let achievements = 0
  let quests = 0
  const addAchievement = (ref: AchievementRefDoc) => {
    const id = relationId(ref.achievement)
    const count = id === null ? null : questsOf(id)
    if (count === null) return
    achievements += 1
    quests += hasOwnQuests(ref) ? (ref.ownQuests ?? []).length : count
  }
  const addQuest = (guide: Relation<{ id: number }>, title?: string | null) => {
    const id = relationId(guide ?? null)
    if ((id !== null && guideVisible(id)) || title?.trim()) quests += 1
  }
  for (const part of parts) {
    if (part.blockType === 'dofusAchievement') addAchievement(part)
    else if (part.blockType === 'dofusMetalogro') {
      for (const row of part.achievements ?? []) addAchievement(row)
    } else if (part.blockType === 'dofusQuests') {
      for (const row of part.quests ?? []) if (!isLinkRow(row)) addQuest(row.guide, row.title)
    } else if (part.blockType === 'dofusQuest') addQuest(part.guide, part.title)
  }
  return { achievements, quests }
}

/** Una fila de una página de logro: su nombre y sus misiones de DofusDB. */
export interface PageQuestRow {
  name: string
  ids: readonly number[]
}

/**
 * Las filas de misiones de un Dofus como las cuenta el progreso (QUEST-2, el porcentaje de su
 * tarjeta en el índice): cada fila, sus misiones de DofusDB (varias en una de alternativas,
 * hecha con cualquiera). Las que el juego pide juntas (shared) son una fila cada una, sin
 * repetir, también si las explica una sola guía. Una fila de Torre sin misión propia es la de su
 * nombre en la página del logro (rowNamed). Recorre las partes como countParts; una fila sin
 * misión que el progreso sepa marcar no cuenta.
 */
export function partQuestRows(
  parts: readonly PartDoc[],
  pageRows: (achievementId: number) => readonly PageQuestRow[] | null,
  guideQuest: (guideId: number) => number | null,
  shared?: SharedQuests,
): number[][] {
  const rows: number[][] = []
  const split = new Set<number>()
  const pushEach = (ids: readonly number[]) => {
    for (const id of ids) {
      if (split.has(id)) continue
      split.add(id)
      rows.push([id])
    }
  }
  const push = (ids: readonly number[]) => {
    const row = [...new Set(ids)]
    if (isSharedRow(row, shared)) pushEach(shared!.get(row[0]!)!.ids)
    else if (row.length > 0) rows.push(row)
  }
  const pushGuides = (
    guides: (Relation<{ id: number }> | undefined)[],
    named?: readonly number[],
  ) => {
    const ids = [...new Set(guides.flatMap((guide) => ofGuide(guide) ?? []))]
    if (ids.length === 0) return push(named ?? [])
    const only = ids.length === 1 ? guideQuestIds(ids[0]!, shared) : null
    if (only?.allQuests) pushEach(only.questIds)
    else push(ids)
  }
  const ofGuide = (guide: Relation<{ id: number }> | undefined) => {
    const id = relationId(guide ?? null)
    return id === null ? null : guideQuest(id)
  }
  const addAchievement = (ref: AchievementRefDoc) => {
    const id = relationId(ref.achievement)
    const page = id === null ? null : pageRows(id)
    if (page === null) return
    if (!hasOwnQuests(ref)) return page.forEach((row) => push(row.ids))
    for (const row of ref.ownQuests ?? []) {
      pushGuides(row.guides ?? [], rowNamed(page, ({ name }) => name, row.title)?.ids)
    }
  }
  for (const part of parts) {
    if (part.blockType === 'dofusAchievement') addAchievement(part)
    else if (part.blockType === 'dofusMetalogro') {
      for (const row of part.achievements ?? []) addAchievement(row)
    } else if (part.blockType === 'dofusQuests') {
      for (const row of part.quests ?? []) pushGuides([row.guide])
    } else if (part.blockType === 'dofusQuest') pushGuides([part.guide])
  }
  return rows
}

/** Las filas en el atributo `data-q` de su tarjeta: «12 34,35» (filas por espacios). */
export const questRowsAttr = (rows: readonly number[][]) =>
  rows.length > 0 ? rows.map((row) => row.join(',')).join(' ') : undefined

/** El texto de una nota de Torre, con sus párrafos seguidos. */
function plainText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const { text, children } = node as { text?: unknown; children?: unknown }
  if (typeof text === 'string') return text
  return Array.isArray(children)
    ? children
        .map(plainText)
        .filter((part) => part.trim())
        .join(' ')
    : ''
}

/** Un nodo del texto enriquecido, lo justo para recorrerlo. */
interface LexicalNode {
  type?: string
  text?: string
  fields?: LinkFields
  children?: LexicalNode[]
}

type RichRoot = NonNullable<RichTextState>['root']

/** El texto enriquecido con solo estos nodos en su raíz. */
const withChildren = (state: NonNullable<RichTextState>, children: LexicalNode[]) =>
  ({ ...state, root: { ...state.root, children } }) as RichTextState

const paragraphOf = (children: LexicalNode[]): LexicalNode =>
  ({ type: 'paragraph', format: '', indent: 0, version: 1, direction: null, children }) as never

/** Las líneas de un texto: cada punto de una lista (y los de sus sublistas) y cada párrafo. */
function textLines(nodes: LexicalNode[]): LexicalNode[] {
  return nodes.flatMap((node): LexicalNode[] => {
    if (node.type !== 'list') return [node]
    return (node.children ?? []).flatMap((item) => {
      const inline = (item.children ?? []).filter((child) => child.type !== 'list')
      const nested = (item.children ?? []).filter((child) => child.type === 'list')
      const own = inline.some((child) => plainText(child).trim()) ? [paragraphOf(inline)] : []
      return [...own, ...textLines(nested)]
    })
  })
}

// «Logro: Un clan variopinto»: el enlace es un logro, no una misión.
const ACHIEVEMENT_PREFIX = /^\s*logro\s*:\s*$/iu

/**
 * Si una línea es solo un enlace a la web de Torre, esta o la de siempre (sin contar
 * espacios ni el punto final), su texto y adónde lleva: es una misión de Prerrequisitos o, con
 * «Logro:» delante, un logro.
 */
function loneSiteLink(
  line: LexicalNode,
): { label: string; href: string; achievement: boolean } | null {
  // Torre puede dejar «Logro» y «: » en dos trozos, uno en negrita.
  const children = line.children ?? []
  const start = children.findIndex((child) => child.type !== 'text')
  const before = children.slice(0, Math.max(start, 0))
  const achievement = ACHIEVEMENT_PREFIX.test(before.map((child) => child.text ?? '').join(''))
  const parts = (achievement ? children.slice(start) : children).filter(
    (child) => child.type !== 'text' || !/^[\s.]*$/u.test(child.text ?? ''),
  )
  const [only] = parts
  if (parts.length !== 1 || (only!.type !== 'link' && only!.type !== 'autolink')) return null
  const href = linkHref(only!.fields ?? {})
  const label = plainText(only).trim().replace(/\.$/u, '').trim()
  const page = href && /^(\/(?!\/)|https?:)/u.test(href) && !isExternalHref(href)
  return page && label ? { label, href, achievement } : null
}

/** El slug de una página del sitio, de un enlace relativo a ella. */
const slugOf = (href: string) => /^\/([\w-]+)$/u.exec(href)?.[1]

/** La primera página del sitio que enlaza lo que dice Torre. */
function introLink(state: RichTextState | null | undefined): string | undefined {
  const find = (nodes: LexicalNode[]): string | undefined => {
    for (const node of nodes) {
      const href = node.type === 'link' ? linkHref(node.fields ?? {}) : null
      if (href && slugOf(href)) return href
      const inside = find(node.children ?? [])
      if (inside) return inside
    }
  }
  return find((state?.root?.children ?? []) as LexicalNode[])
}

/** Los slugs que enlazan solos las líneas de Prerrequisitos: sus guías se leen aparte. */
export function prerequisiteSlugs(state: RichTextState | null | undefined): string[] {
  if (!state?.root) return []
  return textLines((state.root as RichRoot).children as LexicalNode[]).flatMap((line) => {
    const link = loneSiteLink(line)
    return (link && !link.achievement && slugOf(link.href)) || []
  })
}

/** Los nombres de objeto que pueden decir las líneas de Recompensas de Torre (readNoteItems). */
export function dofusRewardNames(state: RichTextState | null | undefined): string[] {
  if (!state?.root) return []
  return rewardLineNames(
    textLines((state.root as RichRoot).children as LexicalNode[]).map((line) => plainText(line)),
  )
}

/** Si un punto de lista tiene texto propio: cuenta como línea (textLines). */
const ownText = (item: LexicalNode) =>
  (item.children ?? []).some((child) => child.type !== 'list' && plainText(child).trim())

/**
 * El texto sin las líneas marcadas (por su número en textLines), y sin las listas que se
 * quedan vacías. at lleva la cuenta entre llamadas.
 */
function withoutLines(nodes: LexicalNode[], taken: boolean[], at = { line: 0 }): LexicalNode[] {
  return nodes.flatMap((node): LexicalNode[] => {
    if (node.type !== 'list') return taken[at.line++] ? [] : [node]
    const children = (node.children ?? []).flatMap((item): LexicalNode[] => {
      const own = ownText(item) && taken[at.line++]
      const nested = (item.children ?? []).filter((child) => child.type === 'list')
      const inline = (item.children ?? []).filter((child) => child.type !== 'list')
      const rest = withoutLines(nested, taken, at)
      const kept = [...(own ? [] : inline), ...rest]
      return kept.length ? [{ ...item, children: kept }] : []
    })
    return children.length ? [{ ...node, children }] : []
  })
}

/**
 * Las Recompensas de Torre: cada línea que nombra un objeto del juego pasa a ser ese objeto,
 * con su icono y cantidad (foldRewardNotes), y se quita del texto, que se queda con lo demás.
 * Sin ningún objeto, el texto sale tal cual.
 */
function rewardsView(
  state: RichTextState | null | undefined,
  noteItems: ReadonlyMap<string, NoteItemDoc> | undefined,
  titles: TitleLinks | undefined,
  except: string,
): { rewards: RichTextState | null; rewardItems: RewardItem[] } {
  if (!state?.root) return { rewards: null, rewardItems: [] }
  const nodes = (state.root as RichRoot).children as LexicalNode[]
  const { items, taken } = foldRewardNotes(
    textLines(nodes).map((line) => plainText(line)),
    noteItems ?? new Map(),
    [],
  )
  if (!items.length) return { rewards: state, rewardItems: [] }
  const rest = withoutLines(nodes, taken)
  const shown = rest.some((node) => plainText(node).trim() || node.type === 'upload')
  return {
    rewards: shown ? withChildren(state, rest) : null,
    rewardItems: linkRewardItems(items, titles, except),
  }
}

/** Prerrequisitos de Torre, línea a línea (PrerequisiteLine). */
function prerequisiteLines(data: DofusGuideData): PrerequisiteLine[] {
  const state = data.guide.prerequisites
  if (!state?.root) return []
  const nodes = (state.root as RichRoot).children as LexicalNode[]
  return textLines(nodes)
    .filter((line) => plainText(line).trim() || line.type === 'upload')
    .map((line): PrerequisiteLine => {
      const link = loneSiteLink(line)
      if (!link) return { kind: 'text', text: withChildren(state, [line]) }
      const { achievement, ...row } = link
      if (achievement) return { kind: 'achievement', ...row }
      return { kind: 'quest', ...row, ...prerequisiteFacts(data, row.href) }
    })
}

/** Quién da una misión previa, y «Misión de Cania, nivel 120». */
function prerequisiteFacts(data: DofusGuideData, href: string) {
  const guide = data.prerequisiteGuides?.get(slugOf(href) ?? '')
  if (!guide) return {}
  const { giver } = questFacts(data, guide.quest)
  const meta = s.questMeta(guideZone(guide as never), guideLevel(guide as never))
  return { ...(giver && { giver }), ...(meta && { meta }) }
}

// «3 x combates (solo).»: la cantidad, aparte, como en «Necesitarás en total».
const NOTE_QUANTITY = /^(\d+)\s*[xX×]\s+/u

/** La nota de Torre sin el «3 x» del principio, y esa cantidad. Sin él, la nota tal cual. */
function noteQuantity(state: RichTextState): { quantity?: number; text: RichTextState } {
  const [first, ...rest] = (state?.root?.children ?? []) as LexicalNode[]
  const [lead, ...after] = first?.children ?? []
  const match = lead?.type === 'text' ? NOTE_QUANTITY.exec(lead.text ?? '') : null
  if (first?.type !== 'paragraph' || !lead || !match) return { text: state }
  const left = lead.text!.slice(match[0].length)
  const children = [...(left ? [{ ...lead, text: left }] : []), ...after]
  return {
    quantity: Number(match[1]),
    text: withChildren(state!, [{ ...first, children }, ...rest]),
  }
}

/** Lo que dice una nota sin cantidad ni punto final («Mazmorra Wey Wabbit»). */
const noteLabel = (text: RichTextState) => needNote(plainText(text?.root).trim()).label

/**
 * Si una nota va como mazmorra: todas las del grupo Mazmorras, que Torre (o la importación,
 * con datos) puso ahí, y en Combates, como en «Necesitarás en total» de las páginas de logro,
 * las que dicen «mazmorra». En los demás grupos una nota sale tal cual.
 */
function isDungeonRow(group: string | null | undefined, label: string): boolean {
  if (!label) return false
  return group === 'mazmorras' || (group === 'combates' && isDungeonNote(label))
}

/**
 * Las notas de Necesitarás que van como mazmorra, sin cantidad y una vez cada una: con ellas
 * se buscan los jefes (readDungeonBosses).
 */
export function dungeonNoteLabels(guide: Pick<DofusGuideDoc, 'needs'>): string[] {
  const labels = (guide.needs?.groups ?? []).flatMap((group) =>
    (group.rows ?? []).flatMap((row) => {
      if (row.blockType !== 'needNote') return []
      const label = noteLabel(row.text)
      return isDungeonRow(group.name, label) ? [label] : []
    }),
  )
  return [...new Set(labels)]
}

// La franja de nivel con la que Torre abre las notas por nivel («Nivel 80 al 114: Malefíscof.»,
// «Nivel 180+: Templo del Dios Kao.»): el texto antes de los dos puntos es el rango.
const LEVEL_RANGE = /^\s*(nivel\s+\d+\s*(?:\+|(?:a|al)\s+\d+))\s*:/iu

/** Una opción de una mazmorra que pide una guía de Dofus: su nota y, si va por nivel, el rango. */
export interface DungeonNeedOption {
  label: string
  range?: string
}

/**
 * Las mazmorras que pide «Necesitarás», una entrada por cada una, en su orden (planificador):
 * las mismas notas que van como mazmorra en la página (dungeonNoteLabels). Las notas seguidas
 * de un grupo que abren con un rango de nivel son una sola entrada con varias opciones, cada
 * una con su rango tal cual lo escribió Torre; cualquier otra es una entrada de una opción.
 */
export function dungeonNeedEntries(guide: Pick<DofusGuideDoc, 'needs'>): DungeonNeedOption[][] {
  const entries: DungeonNeedOption[][] = []
  for (const group of guide.needs?.groups ?? []) {
    let levels: DungeonNeedOption[] | null = null
    for (const row of group.rows ?? []) {
      if (row.blockType !== 'needNote') continue
      const label = noteLabel(row.text)
      if (!isDungeonRow(group.name, label)) continue
      const range = LEVEL_RANGE.exec(label)?.[1]?.replace(/\s+/gu, ' ').trim()
      if (!range) {
        levels = null
        entries.push([{ label }])
        continue
      }
      if (!levels) {
        levels = []
        entries.push(levels)
      }
      levels.push({ label, range })
    }
  }
  return entries
}

/**
 * Los objetos que nombra una nota de Recursos, Equipables o Consumibles: con su cantidad delante,
 * salen como cualquier objeto y se copian. «1 x Pandasahi o 1 x Pandaporo» son dos. Una frase con
 * algo más entre paréntesis («4 x recursos… (según tu gusto)») se queda como está.
 */
function namedNeeds(group: string | null | undefined, text: RichTextState) {
  if (!COPIED_NEED_GROUPS.some((key) => key === group)) return []
  const line = plainText(text?.root).trim()
  if (line.includes('(')) return []
  const needs = line.split(/\s+o\s+(?=\d+\s*[xX×]\s)/u).map((one) => needNote(one.trim()))
  return needs.flatMap(({ quantity, label }) => (quantity ? [{ quantity, name: label }] : []))
}

/** Los nombres que se copian de las notas de Necesitarás, para buscar sus iconos (readNoteItems). */
export const dofusNeedNames = (guide: Pick<DofusGuideDoc, 'needs'>): string[] =>
  (guide.needs?.groups ?? []).flatMap((group) =>
    (group.rows ?? []).flatMap((row) =>
      row.blockType === 'needNote' ? namedNeeds(group.name, row.text).map(({ name }) => name) : [],
    ),
  )

type NeedsData = Pick<DofusGuideData, 'dungeonBosses' | 'noteItems'>

function needRows(
  rows: NeedRowDoc[],
  group: string | null | undefined,
  { dungeonBosses: bosses, noteItems }: NeedsData,
): NeedRowView[] {
  return rows.flatMap((row): NeedRowView[] => {
    if (row.blockType === 'needNote') {
      const named = namedNeeds(group, row.text)
      if (named.length) {
        return named.map(({ name, quantity }, index) => {
          const doc = shown(noteItems?.get(needKey(name)))
          return {
            kind: 'item' as const,
            item: doc ? gameItem(doc) : { name },
            quantity,
            ...(index > 0 && { or: true as const }),
          }
        })
      }
      const label = noteLabel(row.text)
      // El texto de Torre no cambia: la cantidad va aparte y el icono, en el hueco.
      const note = { kind: 'note' as const, ...noteQuantity(row.text) }
      if (!isDungeonRow(group, label)) {
        return [group === 'combates' ? { ...note, combat: true } : note]
      }
      const boss = image(bosses.get(needKey(label)))
      return [{ ...note, dungeon: true, ...(boss && { boss }) }]
    }
    // Un objeto que Torre ocultó no sale.
    if (hiddenByTorre(row.item)) return []
    const linked = populated(row.item)
    const name = linked?.name || row.name
    if (!name) return []
    const item = linked ? gameItem({ ...linked, name }) : { name }
    return [{ kind: 'item', item, quantity: row.quantity, ...(row.note && { note: row.note }) }]
  })
}

/**
 * El paso a paso: los mismos bloques que una guía de misión, ya listos para pintar (entrada,
 * pasos y cierre). Un paso sin bloques que pintar ni coordenadas no cuenta. Su primera
 * captura no va con prioridad: está debajo de la ficha.
 */
function dofusBody(guide: DofusGuideDoc): GuideContent {
  const content = guideContent({ title: guide.name, body: guide.body }, { priority: false })
  const steps = content.steps.filter((step) => step.blocks.length > 0 || step.coordinates)
  return { ...content, steps }
}

/** Sin mayúsculas, tildes ni «:» final: para ver si un subtítulo solo repite el grupo. */
const plainKey = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/[:.\s]+$/u, '')
    .trim()

/**
 * El subtítulo de Torre como sale en la página («1 × Mazmorra:»), o nada si solo repite el
 * nombre del grupo («Combates» bajo Combates).
 */
function subtitleView(subtitle: string | null | undefined, label: string | undefined) {
  const text = subtitle?.trim()
  if (!text) return undefined
  if (label && [plainKey(label), plainKey(label).replace(/s$/u, '')].includes(plainKey(text))) {
    return undefined
  }
  const shown = text.replace(/^(\d[\d\s]*?)\s*x\s+/iu, '$1 × ').replace(/[:.\s]+$/u, '')
  return `${shown}:`
}

/**
 * Necesitarás por grupos. Con todos los grupos en la lista fija (need-groups.ts), en su orden
 * y con su nombre en español: los grupos iguales salen juntos, cada uno con su subtítulo de
 * Torre encima de sus filas, y «Otros» solo va sin título. Si alguno no tiene grupo (una guía
 * migrada que la importación aún no ordenó), todo queda en el orden guardado, sin mover filas.
 */
function needsView(data: DofusGuideData): DofusGuideView['needs'] {
  const { guide } = data
  // Un título de Torre sin filas («1 x Mazmorra:» sobre «Dependiendo de tu nivel:») se queda,
  // encima de las de su grupo; sin nada debajo en todo el grupo, no sale.
  const stored = (guide.needs?.groups ?? []).flatMap((group) => {
    const rows = needRows(group.rows ?? [], group.name, data)
    return rows.length || group.subtitle?.trim() ? [{ ...group, rows }] : []
  })
  const legacy = stored.some((group) => !isNeedGroup(group.name))
  const groups: NeedGroupView[] = []
  for (const group of stored) {
    const name = isNeedGroup(group.name) ? needGroupLabel(group.name) : undefined
    const subtitle = subtitleView(group.subtitle, name)
    const part = { ...(subtitle && { subtitle }), rows: group.rows }
    const same = legacy ? undefined : groups.find((known) => known.key === group.name)
    if (!same) {
      groups.push({ key: group.name ?? null, ...(name && { name }), parts: [part] })
      continue
    }
    const last = same.parts.at(-1)!
    // Las filas sueltas de un mismo grupo van juntas.
    if (!part.subtitle && !last.subtitle) last.rows.push(...part.rows)
    else same.parts.push(part)
  }
  const shown = groups.filter((group) => group.parts.some((part) => part.rows.length > 0))
  groups.splice(0, groups.length, ...shown)
  if (groups.length === 0) return null
  if (!legacy) {
    groups.sort(
      (a, b) => NEED_GROUPS.indexOf(a.key as NeedGroup) - NEED_GROUPS.indexOf(b.key as NeedGroup),
    )
    // «Otros» solo dice algo junto a otros grupos: solo y sin subtítulos, va sin título.
    const [only] = groups
    if (groups.length === 1 && only!.key === 'otros' && !only!.parts.some((p) => p.subtitle)) {
      delete only!.name
    }
  }
  const note = guide.needs?.note?.trim()
  return { title: guide.needs?.title || s.needs, ...(note && { note }), groups }
}

/** El PNJ que da una misión y su nivel, de la misión de una guía. */
function questFacts(data: PartsData, found: QuestGuideDoc['quest'] | undefined) {
  const quest = found ? corrected(found) : found
  const npcId = quest?.startPositions?.find((start) => start.npcId != null)?.npcId
  const giver = npcId != null ? image(shown(data.givers.get(npcId))?.renderRight) : undefined
  const level = quest?.levelMin && quest.levelMin > 0 ? quest.levelMin : undefined
  return { ...(level && { level }), ...(giver && { giver }) }
}

const visibleGuide = (data: PartsData, ref: Relation<{ id: number }>) => {
  const id = relationId(ref ?? null)
  return id === null ? undefined : data.questGuides.get(id)
}

/**
 * Una misión de una parte como tarjeta: su PNJ, su nivel y su título enlazado a su guía. El
 * título es el texto de Torre si lo hay. Sin guía visible, con texto de Torre, sale sin enlace
 * («Sin guía todavía»); sin nada, no sale.
 */
function guideCard(
  data: PartsData,
  guideRef: Relation<{ id: number }>,
  position: number,
  extra: { title?: string | null; note?: string | null } = {},
): DofusQuestCard | null {
  const guide = visibleGuide(data, guideRef)
  const title = extra.title?.trim() || guide?.title
  if (!title) return null
  return {
    position,
    title,
    ...(guide && { href: `/${guide.slug}`, ...questFacts(data, guide.quest) }),
    ...(guide && questIdsOf(data, [guide.quest])),
    ...(extra.note && { note: extra.note }),
  }
}

/**
 * `questIds` de una fila de guías, si alguna de sus misiones lo tiene (QUEST-2). La de una guía
 * que explica varias que van juntas, todas: la fila dice lo mismo que la guía que abre.
 */
function questIdsOf(
  data: PartsData,
  quests: (QuestDoc | null | undefined)[],
): Pick<DofusQuestCard, 'questIds' | 'allQuests'> {
  const questIds = rowQuestIds(quests)
  if (questIds.length === 0) return {}
  if (questIds.length === 1) return guideQuestIds(questIds[0]!, data.sharedQuests)
  return { questIds, ...(isSharedRow(questIds, data.sharedQuests) && { allQuests: true }) }
}

/** Los separadores con los que Torre junta varias misiones en una fila: « - », « o », « / ». */
const ALTERNATIVES = /(\s+[-–—/]\s+|\s+o\s+)/u

/**
 * Una fila de la lista de un logro de Torre. Con una guía, como cualquier misión; con varias
 * («La fatalidad - El destino - La rivalidad»), cada trozo del texto enlaza la suya, el nivel
 * es el más bajo y no hay PNJ. Si los trozos no casan con las guías, el texto entero enlaza
 * la primera.
 */
function torreRowCard(data: PartsData, row: QuestRowDoc, position: number): DofusQuestCard {
  const guides = (row.guides ?? []).flatMap((ref) => visibleGuide(data, ref) ?? [])
  const title = row.title.trim()
  const note = row.note ? { note: row.note } : {}
  if (guides.length <= 1) {
    return guideCard(data, guides[0]?.id ?? null, position, { title, ...note })!
  }
  const levels = guides.flatMap((guide) => questFacts(data, guide.quest).level ?? [])
  const level = levels.length ? Math.min(...levels) : undefined
  const pieces = title.split(ALTERNATIVES)
  const texts = pieces.filter((_, index) => index % 2 === 0)
  const card = {
    position,
    title,
    ...(level && { level }),
    ...note,
    ...questIdsOf(
      data,
      guides.map((guide) => guide.quest),
    ),
  }
  if (texts.length !== guides.length) return { ...card, href: `/${guides[0]!.slug}` }
  const links = pieces.map((text, index) =>
    index % 2 === 0 ? { text, href: `/${guides[index / 2]!.slug}` } : { text },
  )
  return { ...card, links }
}

/** Lo que Torre enlaza en una lista de misiones que no es una misión. */
function linkCard(data: PartsData, row: LooseQuestDoc, position: number): DofusQuestCard {
  const written = siteOrWebHref(row.link)
  const href = written && ownLink(data, written)
  return {
    kind: 'link',
    position,
    title: row.title?.trim() || row.link!,
    ...(href && { href }),
    ...(row.note && { note: row.note }),
  }
}

function achievementPart(data: PartsData, ref: AchievementRefDoc): AchievementPartView | null {
  const id = relationId(ref.achievement)
  const page = id === null ? undefined : data.achievements.get(id)
  if (!page) return null
  const pageCards = questCards(
    // Las que el juego pide enteras se saben aquí por sharedQuests: el logro llega sin las suyas.
    questRows(page).map((row) =>
      isSharedRow(rowQuestIds(row.quests), data.sharedQuests) ? { ...row, all: true } : row,
    ),
    data.guideByQuest,
    data.givers,
  )
  const ownCard = (row: QuestRowDoc, index: number): DofusQuestCard => {
    const card = torreRowCard(data, row, index + 1)
    if (card.questIds) return card
    const { questIds, allQuests } = rowNamed(pageCards, ({ title }) => title, row.title) ?? {}
    return { ...card, ...(questIds && { questIds }), ...(allQuests && { allQuests }) }
  }
  const quests = hasOwnQuests(ref) ? (ref.ownQuests ?? []).map(ownCard) : pageCards
  const disabled = page.state !== 'published'
  const icon = image(shown(page.achievement)?.icon)
  // En preparación no tiene página: el enlace de Torre lleva a la suya, en su web, o aquí si
  // este sitio ya sirve esa dirección.
  const path = ref.link ? ownSitePath(ref.link) : null
  const href = !disabled
    ? `/${page.slug}`
    : path !== null
      ? resolveSiteLink(path, data.live ?? (() => false))
      : undefined
  return {
    name: page.name,
    ...(href && { href }),
    disabled,
    ...(icon && { icon }),
    ...(ref.note && { note: ref.note }),
    quests,
  }
}

/** Las partes de una guía, en su orden, con lo que un visitante ve de cada logro y misión. */
export function partViews(data: PartsData): PartView[] {
  return (data.guide.parts ?? []).flatMap((part): PartView[] => {
    switch (part.blockType) {
      case 'dofusAchievement': {
        const achievement = achievementPart(data, part)
        return achievement ? [{ kind: 'achievement', achievement }] : []
      }
      case 'dofusMetalogro': {
        const achievements = (part.achievements ?? []).flatMap((row) => {
          const view = achievementPart(data, row)
          return view ? [view] : []
        })
        if (achievements.length === 0) return []
        return [{ kind: 'metalogro', name: part.name, achievements }]
      }
      case 'dofusQuests': {
        // Las misiones van numeradas; lo que Torre enlaza que no es una misión, sin número.
        let position = 0
        const quests = (part.quests ?? []).flatMap((row) => {
          if (isLinkRow(row)) return [linkCard(data, row, position)]
          const card = guideCard(data, row.guide ?? null, position + 1, row)
          if (card) position += 1
          return card ? [card] : []
        })
        if (quests.length === 0) return []
        return [{ kind: 'quests', ...(part.title && { title: part.title }), quests }]
      }
      case 'dofusQuest': {
        const quest = guideCard(data, part.guide, 1, part)
        return quest ? [{ kind: 'quest', quest }] : []
      }
      case 'dofusNote':
        return [{ kind: 'note', text: part.text }]
    }
  })
}

/** «¿Cuál sigue?»: los Dofus publicados, en el orden de Torre. */
function eggRow(list: readonly DofusListDoc[], currentId: number): DofusListItem[] {
  const published = list.filter((doc) => doc.state === 'published' || doc.id === currentId)
  const next = (published.findIndex((doc) => doc.id === currentId) + 1) % published.length
  return published.map((doc, index) => {
    const egg = image(doc.egg)
    const work = doc.quests ? s.quests(doc.quests) : s.body
    return {
      name: doc.name,
      href: `/${doc.slug}`,
      current: doc.id === currentId,
      next: index === next && doc.id !== currentId,
      ...(egg && { egg }),
      meta: doc.level ? `${work}, ${s.level(doc.level).toLowerCase()}` : work,
    }
  })
}

/** Las filas de Torre sin enlace toman el de la página publicada que se llama como ellas. */
function withTitleLinks(parts: PartView[], titles: TitleLinks | undefined, except: string) {
  const link = <T extends { title: string; href?: string; kind?: string }>(cards: T[]) =>
    linkCardTitles(cards, titles, except)
  return parts.map((part): PartView => {
    switch (part.kind) {
      case 'achievement':
        return {
          ...part,
          achievement: { ...part.achievement, quests: link(part.achievement.quests) },
        }
      case 'metalogro':
        return {
          ...part,
          achievements: part.achievements.map((achievement) => ({
            ...achievement,
            quests: link(achievement.quests),
          })),
        }
      case 'quests':
        return { ...part, quests: link(part.quests) }
      case 'quest':
        return { ...part, quest: link([part.quest])[0]! }
      default:
        return part
    }
  })
}

/**
 * Las frases de la ficha (Prerrequisitos y las notas de Necesitarás sin cantidad) enlazan cada
 * título de una página publicada que nombran, sin enlazar la propia guía. Un título de una
 * palabra solo en Prerrequisitos y con palabras de marco alrededor (src/lib/site/title-links.ts).
 */
function withSheetTitleLinks(
  prerequisites: PrerequisiteLine[],
  needs: DofusGuideView['needs'],
  titles: TitleLinks | undefined,
  except: string,
): Pick<DofusGuideView, 'prerequisites' | 'needs'> {
  if (!titles) return { prerequisites, needs }
  return {
    prerequisites: prerequisites.map((line) =>
      line.kind === 'text'
        ? { ...line, text: withInlineTitleLinks(line.text, titles, { except, singles: true }) }
        : line,
    ),
    needs: needs && {
      ...needs,
      groups: needs.groups.map((group) => ({
        ...group,
        parts: group.parts.map((part) => ({
          ...part,
          rows: part.rows.map((row) =>
            row.kind === 'note' && row.quantity == null
              ? { ...row, text: withInlineTitleLinks(row.text, titles, { except }) }
              : row,
          ),
        })),
      })),
    },
  }
}

/** Lo que pinta la página de una guía de Dofus. */
export function dofusGuideView(data: DofusGuideData): DofusGuideView {
  const { guide } = data
  const parts = withTitleLinks(partViews(data), data.titles, `/${guide.slug}`)
  // Las cifras de lo que la página enseña.
  const achievementViews = parts.flatMap((part) =>
    part.kind === 'achievement'
      ? [part.achievement]
      : part.kind === 'metalogro'
        ? part.achievements
        : [],
  )
  const counts = {
    achievements: achievementViews.length,
    quests:
      achievementViews.reduce((total, view) => total + view.quests.length, 0) +
      parts.reduce(
        (total, part) =>
          total +
          (part.kind === 'quests'
            ? part.quests.filter((quest) => quest.kind !== 'link').length
            : part.kind === 'quest'
              ? 1
              : 0),
        0,
      ),
  }
  const body = dofusBody(guide)
  const stops = pathStops(parts, {
    places: data.questPlaces,
    body: body.intro.length + body.steps.length + body.outro.length > 0,
  })
  // Sin nada en el camino, la misión es la que Torre enlaza en lo que dice (Dofawa).
  const first = stops.length
    ? stops
        .flatMap((stop) => stop.quests)
        .map((quest) => quest.href ?? quest.links?.find((link) => link.href)?.href)
        .find(Boolean)
    : introLink(guide.intro)
  const videoId = guide.video ? youtubeId(guide.video) : null
  const poster = image(guide.videoPoster)
  const egg = image(dofusEgg(guide))
  // La checklist de la web si está publicada; si no (En preparación), la de Squarespace.
  const checklistHref = data.checklist
    ? `/${data.checklist.slug}`
    : guide.checklist?.url && ownLink(data, guide.checklist.url)
  const checklist =
    guide.checklist?.name && checklistHref
      ? { name: guide.checklist.name, href: checklistHref }
      : null

  return {
    title: guide.name,
    ...(egg && { egg }),
    ...(guide.color && { color: guide.color }),
    ...(stops.length > 0 && { work: dofusWork(counts) }),
    ...(guide.level && {
      level: guide.tag ? `${s.level(guide.level)}, ${s.kinds[guide.tag]}` : s.level(guide.level),
    }),
    ...withSheetTitleLinks(prerequisiteLines(data), needsView(data), data.titles, `/${guide.slug}`),
    ...rewardsView(guide.rewards, data.noteItems, data.titles, `/${guide.slug}`),
    intro: guide.intro ?? null,
    outro: guide.outro ?? null,
    body,
    stops,
    bar: barStops(stops, s.body),
    ...(first && { first }),
    video: videoId ? { id: videoId, title: guide.name, ...(poster && { poster }) } : null,
    checklist,
    eggs: eggRow(data.list, guide.id),
    breadcrumb: buildBreadcrumb(
      [{ name: s.index, href: DOFUS_INDEX_PATH }],
      { name: guide.name, href: `/${guide.slug}` },
      data.siteUrl,
    ),
  }
}
