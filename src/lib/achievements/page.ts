// De la página de logro guardada a lo que pintan los componentes (DESIGN.md, Achievement
// page). Código puro, sin Payload ni React: la ruta carga los documentos y esto decide qué
// se enseña. Lo que no está no se inventa.

import type { GameItem } from '@/components/game/types'
import type { ImageAsset } from '@/components/ui/types'
import { itemGroup } from '@/lib/dofus-guides/need-groups'
import { neededItems, QUEST_ITEM_SUPER_TYPE_ID } from '@/lib/guides/format'
import { corrected, hiddenByTorre, type Correction } from '@/lib/game-data/correction'
import { gameItem, linkRewardItems, type NeedNote, type QuestHeaderData } from '@/lib/guides/page'
import {
  isDungeonNote,
  isItemNote,
  needKey,
  noteItemName,
  noteKey,
  noteLines,
} from '@/lib/guides/need-notes'
import type { LinkedNeeds } from '@/lib/guides/summary'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { prerequisiteLink, type TitleLinks, type TitleSegment } from '@/lib/site/title-links'
import type { Media } from '@/payload-types'

export { isDungeonNote, needKey } from '@/lib/guides/need-notes'

import type { GuideAchievement } from './queries'
import { achievementPageStrings as s, type PageState } from './strings'

/** El índice de metalogros. */
export const METALOGROS_PATH = '/metalogros'

/** Un metalogro es su panel en el índice: /metalogros#astrub. */
export const metalogroHref = (slug: string) =>
  `${METALOGROS_PATH}#${slug.replace(/^metalogro-/, '')}`

type Relation<T> = number | T | null | undefined
type MediaRef = Relation<Media | (Partial<Media> & { id: number })>
/** Lo que Torre corrigió de un dato del juego (src/lib/game-data/correction.ts). */
type Corrected = { correction?: Correction | null }

export interface QuestDoc extends Corrected {
  id: number
  /** La clave de la misión en el progreso (QUEST-2): la de DofusDB, no la de Payload. */
  dofusId?: number | null
  name?: string | null
  levelMin?: number | null
  startPositions?: { npcId?: number | null }[] | null
  prerequisites?: Relation<{ id: number; name?: string | null }>[] | null
  /** Sus etapas de DofusDB: un objetivo «bring» con objeto es que la misión se lo queda. */
  stages?: { objectives?: { kind?: string | null; itemId?: number | null }[] | null }[] | null
}

/** Un objetivo del juego que son misiones: una, o varias alternativas. */
export interface GameQuestRow {
  quests?: Relation<{ dofusId?: number | null }>[] | null
}

/** Una página de logro con depth 2: su logro con el icono, su metalogro y sus misiones. */
export interface PageDoc {
  id: number
  name: string
  slug: string
  state: PageState
  /** «Actualizado el» y el JSON-LD (src/lib/content-date/format.ts). */
  createdAt?: string
  contentUpdatedAt?: string | null
  points?: number | null
  quests?: { name?: string | null; quests?: Relation<QuestDoc>[] | null }[] | null
  /** Las vías del logro, en orden (Traidor y No traidor): reparten las filas de alternativas. */
  paths?: { name?: string | null }[] | null
  rewards?: {
    experience?: number | null
    kamas?: number | null
    items?:
      | {
          item: Relation<{ id: number; name?: string | null; image?: MediaRef } & Corrected>
          quantity: number
        }[]
      | null
  } | null
  achievement?: Relation<{
    icon?: MediaRef
    correction?: Correction | null
    /** Lo que pide el logro en el juego, para un logro sin misiones (Alineamiento). */
    description?: string | null
    objectives?: { name?: string | null }[] | null
    /** Los objetivos que son misiones: si la fila de Torre junta varios (asksAll). */
    quests?: GameQuestRow[] | null
    countsFor?:
      | {
          name?: string | null
          points?: number | null
          achievements?: number | null
          icon?: MediaRef
        }[]
      | null
  }>
  group?: Relation<{ name: string; slug: string }>
  /** Los Prerrequisitos que escribió Torre; sin filas, se calculan de las misiones. */
  prerequisites?: { text?: string | null; guide?: Relation<{ slug: string }> }[] | null
}

/** Un logro del mismo metalogro, para la columna y el anterior y el siguiente. */
export interface SiblingDoc {
  id: number
  name: string
  slug: string
  state: PageState
  achievement?: Relation<
    { icon?: MediaRef; objectives?: { name?: string | null }[] | null } & Corrected
  >
  quests?: { quests?: Relation<{ levelMin?: number | null } & Corrected>[] | null }[] | null
}

/** La guía publicada de una misión, con su Necesitarás. */
export interface GuideRef {
  questId: number
  slug: string
  needs: {
    items?: unknown
    notes?: string | null
    /** Las mazmorras que Torre eligió a mano para algunas notas (dungeonPicks). */
    dungeons?: DungeonPick[] | null
  } | null
}

/** Una mazmorra elegida a mano para una nota de Necesitarás, en el panel de la guía. */
export interface DungeonPick {
  note?: string | null
  dungeon?: number | { id: number } | null
}

export interface AchievementPageData {
  page: PageDoc
  /** Los logros del metalogro, en orden, este incluido. */
  siblings: SiblingDoc[]
  /** Las guías publicadas de las misiones del logro y de sus prerrequisitos. */
  guides: GuideRef[]
  /** Los PNJ que dan las misiones, por su ID de DofusDB, con sus renders. */
  givers: Map<number, { name?: string | null; renderRight?: MediaRef } & Corrected>
  /** Los objetos del juego que nombran las notas de Necesitarás (readNoteItems, por needKey). */
  noteItems: Map<string, NoteItemDoc>
  /**
   * La imagen del jefe de la mazmorra que nombra cada nota de mazmorra, por su clave
   * (needKey): solo las casadas cuyo jefe tiene imagen (readDungeonBosses).
   */
  dungeonBosses: Map<string, MediaRef>
  /**
   * El fondo de zona (src/lib/zones/read.ts), o null. Una entrada de la caché guardada antes
   * de él no lo trae: sin fondo.
   */
  zoneBackground?: ImageAsset | null
  /**
   * Los títulos de lo publicado: una fila de Torre sin enlace enlaza la página que se llama así
   * (src/lib/site/title-links.ts). Se añade al pintar, no viene de la caché.
   */
  titles?: TitleLinks
  /** El origen público del sitio, para el JSON-LD. */
  siteUrl: string
}

export interface QuestCard {
  position: number
  level?: number
  title: string
  /** Su guía publicada; sin ella, sin enlace. */
  href?: string
  giver?: ImageAsset
  /**
   * Las misiones de DofusDB de la fila, para marcarla como hecha (QUEST-2): varias en una fila
   * de alternativas, que está hecha con cualquiera de ellas.
   */
  questIds?: number[]
  /** La fila pide todas sus misiones, no una de ellas (asksAll). */
  allQuests?: boolean
}

/** Una vía del logro: su nombre, «6 misiones - Niveles 40 a 80», sus misiones y su total. */
export interface QuestPath {
  name: string
  meta: string[]
  quests: QuestCard[]
  /** «Necesitarás en total» de quien elige esta vía: las misiones comunes más las suyas. */
  needs: AchievementNeeds
}

export interface GroupItem {
  name: string
  href?: string
  current: boolean
  /** En preparación: se ve, apagado y sin enlace. */
  disabled: boolean
  icon?: ImageAsset
  quests: number
  /** Sin misiones, cuántos objetivos tiene en el juego (Alineamiento). */
  objectives?: number
  levels?: string
}

export interface CountsFor {
  name: string
  points?: number
  achievements: number
  icon?: ImageAsset
}

export interface BreadcrumbData {
  parents: { name: string; href: string }[]
  jsonLd: {
    '@context': 'https://schema.org'
    '@type': 'BreadcrumbList'
    itemListElement: { '@type': 'ListItem'; position: number; name: string; item: string }[]
  }
}

/** Lo que pide un logro sin misiones, en su lugar: la descripción del juego y los objetivos. */
export interface AchievementObjectives {
  description?: string
  items: string[]
}

export interface AchievementPageView {
  title: string
  icon?: ImageAsset
  /** «3 misiones», «Niveles 15 a 25», «10 puntos»; sin misiones, «2 objetivos». */
  meta: string[]
  facts: Pick<QuestHeaderData, 'prerequisites' | 'rewards'>
  /** «Necesitarás en total», su propia zona bajo la cabecera. */
  needs: AchievementNeeds
  /** Con vías, solo las misiones comunes, las de antes de la división. */
  quests: QuestCard[]
  /** Las vías, cada una con sus misiones desde la división; sin vías, vacío. */
  paths: QuestPath[]
  /** Solo sin misiones: lo que pide el logro según DofusDB, o null si no lo dice. */
  objectives: AchievementObjectives | null
  group: { name: string; items: GroupItem[] } | null
  previous: GroupItem | null
  next: GroupItem | null
  countsFor: CountsFor[]
  breadcrumb: BreadcrumbData
}

function populated<T extends object>(value: Relation<T>): T | null {
  return value && typeof value === 'object' ? value : null
}

/**
 * Un dato del juego poblado tal como lo enseña la web: con lo que Torre corrigió encima, o
 * null si lo ocultó.
 */
function shown<T extends object>(value: Relation<T>): T | null {
  const doc = populated(value)
  return doc && !hiddenByTorre(doc) ? (corrected(doc as never) as T) : null
}

/** Los nombres de los objetivos de DofusDB, sin los vacíos. */
const objectiveNames = (rows: { name?: string | null }[] | null | undefined) =>
  (rows ?? []).flatMap((row) => (row.name?.trim() ? [row.name.trim()] : []))

const icon = (value: MediaRef) => mediaImageAsset(populated(value) as Media | null) ?? undefined
const positive = (value: number | null | undefined) => (value && value > 0 ? value : undefined)

/** El nivel más bajo y el más alto de una lista, como «Niveles 15 a 25», o nada. */
export function levelRange(levels: (number | null | undefined)[]): string | undefined {
  const known = levels.filter((level): level is number => Boolean(level && level > 0))
  if (known.length === 0) return undefined
  return s.levels(Math.min(...known), Math.max(...known))
}

/** El nivel de una fila: el más bajo de sus misiones (las alternativas). */
export function rowLevel(quests: (QuestDoc | null)[]): number | undefined {
  const known = quests.flatMap((quest) => (quest?.levelMin ? [quest.levelMin] : []))
  return known.length ? Math.min(...known) : undefined
}

/** Un objeto de «Necesitarás en total». Sin cantidad cuando lo nombra una nota que no la da. */
export interface NeedItem {
  item: GameItem
  quantity?: number
  /** Lo que las notas decían entre paréntesis («para el elixir»): va bajo el nombre. */
  detail?: string
  /** Un objeto de misión que nombra una nota: con su icono y cantidad, pero sin copia. */
  quest?: true
}

/** «Necesitarás en total» en sus tres grupos (DESIGN.md, Achievement page components). */
export interface AchievementNeeds {
  /** «Objetos»: los que enlazan las guías y los que nombran sus notas, con su icono. */
  items: NeedItem[]
  /** «Combates y mazmorras»: una mazmorra casada lleva la imagen de su jefe. */
  tasks: { quantity?: number; label: string; kind: 'combat' | 'dungeon'; boss?: ImageAsset }[]
  /**
   * «Otros»: el resto de las notas, tal como las escribió Torre.
   * href: la página publicada que nombra la nota entera (src/lib/site/title-links.ts);
   * segments: la nota sin cantidad que nombra títulos dentro de la frase.
   */
  others: { quantity?: number; label: string; href?: string; segments?: TitleSegment[] }[]
}

/** Un objeto del juego que nombra una nota, sin mirar mayúsculas ni tildes (readNoteItems). */
export type NoteItemDoc = {
  id: number
  name: string
  image?: Media | number | null
  dofusId?: number | null
  typeId?: number | null
  superTypeId?: number | null
  correction?: Correction | null
}

/** Lo que dicen las notas de unas guías, para buscar los objetos y mazmorras que nombran. */
export function noteLabels(guides: Pick<GuideRef, 'needs'>[]): string[] {
  const labels = new Set<string>()
  for (const guide of guides) {
    for (const { note, inBlock } of noteLines(guide.needs?.notes)) {
      labels.add(note.label)
      // El objeto sin su paréntesis («12 × Ginseng (para el elixir)»), solo fuera de un bloque.
      if (!inBlock && isItemNote(note)) labels.add(noteItemName(note.label).name)
    }
  }
  return [...labels]
}

/**
 * Las mazmorras que Torre eligió a mano para sus notas, por la clave de la nota (needKey).
 * Las filas se juntan por esa clave en todas las guías, así que la elección también: si dos
 * guías eligen mazmorras distintas para la misma nota, no vale ninguna y la fila vuelve a lo
 * que case por nombre. El resultado no depende del orden de las guías.
 */
export function dungeonPicks(guides: Pick<GuideRef, 'needs'>[]): Map<string, number> {
  const picks = new Map<string, number>()
  const clashing = new Set<string>()
  for (const guide of guides) {
    for (const pick of guide.needs?.dungeons ?? []) {
      const dungeon = typeof pick.dungeon === 'object' ? pick.dungeon?.id : pick.dungeon
      if (!pick.note?.trim() || dungeon == null) continue
      const key = noteKey(pick.note)
      const known = picks.get(key)
      if (known !== undefined && known !== dungeon) clashing.add(key)
      picks.set(key, dungeon)
    }
  }
  for (const key of clashing) picks.delete(key)
  return picks
}

/** Lo que pide cada guía, por su posición en la lista de guías. */
type ByGuide = Map<number, number>

/** Un objeto del total mientras se reúne: lo que pide cada guía al enlazarlo y en sus notas. */
interface ItemTally {
  /** ID de Payload del objeto. */
  id: number
  item: GameItem
  dofusId?: number | null
  superTypeId?: number | null
  linked: ByGuide
  noted: ByGuide
  /** Los paréntesis de las notas que lo nombran, sin repetir. */
  details: Set<string>
}

/** Una nota mientras se reúne: lo que pide cada guía que la escribe con cantidad. */
interface NoteTally {
  note: NeedNote
  /** Dentro de un bloque (noteLines): se queda como nota y no cuenta para ningún objeto. */
  inBlock: boolean
  asked: ByGuide
}

function add(byGuide: ByGuide, guide: number, quantity: number) {
  byGuide.set(guide, (byGuide.get(guide) ?? 0) + quantity)
}

const sum = (quantities: Iterable<number>) => {
  let total = 0
  for (const quantity of quantities) total += quantity
  return total
}

/**
 * Lo que pide cada guía de un objeto. Si la guía lo enlaza y además lo escribe en una nota
 * («25 x Esquíritu majestuoso.» en La última piedra, que enlaza 25), es la misma petición, y
 * la que vale es la de Torre: la nota gana a la enlazada, sea mayor o menor («35 x Belladona.»
 * cuando DofusDB enlaza 70), como en la cabecera de la guía. Nunca las dos sumadas.
 */
function guideAsks(tally: ItemTally): number[] {
  const guides = new Set([...tally.linked.keys(), ...tally.noted.keys()])
  return [...guides].map((guide) => tally.noted.get(guide) ?? tally.linked.get(guide) ?? 0)
}

/** Objetos que no son equipo y tampoco se gastan al usarlos: la cuerda de escalada. */
const KEPT_ITEMS = new Set([9935])

/**
 * Si un objeto solo hay que tenerlo: un equipable de DofusDB (equipo, mascota, Dofus o trofeo)
 * que ninguna misión del logro pide entregar. Las misiones que piden un Dofus Turquesa
 * comprueban que lo tienes y no se lo quedan, así que basta con uno. Hacen falta las dos
 * señales: en las guías publicadas de dev (2026-11-14), todas las armas y mascotas que
 * enlaza Necesitarás y cuatro Dofus (vulbis, zanahowia, moteado y de los vigilantes) se
 * entregan, y más de 300 filas de recursos se gastan sin objetivo de entrega (se fabrica
 * con ellos, abren una mazmorra). Sin ID de DofusDB no se puede comprobar la entrega, y se
 * suma como antes. Enseñar no es entregar: el Cocobur de Negro ébano solo se enseña
 * (objetivo «show»), así que cuenta una vez.
 */
function onlyHeld(tally: ItemTally, brought: Set<number>): boolean {
  if (tally.dofusId == null || brought.has(tally.dofusId)) return false
  return KEPT_ITEMS.has(tally.dofusId) || itemGroup(tally.superTypeId) === 'equipables'
}

/**
 * Lo que hay que reunir para todas las misiones: los objetos y las notas de las guías. Las
 * notas con cantidad («1 x Combate (solo).») se suman; las que no la tienen («Hechizo
 * Captura de almas.», «1 kama») salen tal cual, una vez aunque las repitan varias guías:
 * nada de lo que Torre escribió se pierde. Una nota con cantidad que nombra un objeto del
 * total («2 x Dragopavo pelirrojo.», cuando otra guía lo enlaza como objeto) cuenta para ese
 * objeto: se cruzan al final, así que da igual en qué guía venga cada uno. Si la misma guía lo
 * enlaza, la nota es la misma petición y no se suma (guideAsks). Una nota que dice algo más
 * que la cantidad y el nombre no casa con el objeto y sale tal cual. Una nota cuyo
 * texto es el nombre de un objeto del juego (noteItems) pasa a ser ese objeto, con su
 * icono, y cuenta su cantidad con la que pidan otras notas; las que solo cambian en
 * mayúsculas o tildes cuentan como él. Un objeto que se gasta suma lo que pide cada guía; uno
 * que solo hay que tener (onlyHeld) se queda con lo que pide la guía que más pide. Nada
 * depende del orden de las guías. El resto se reparte en combates y mazmorras, y otros.
 */
function totalNeeds(
  guides: GuideRef[],
  noteItems: Map<string, NoteItemDoc>,
  dungeonBosses: Map<string, MediaRef>,
  brought: Set<number>,
): AchievementNeeds {
  const { needs, rows } = countNeeds(guides, noteItems, dungeonBosses, brought)
  return { ...needs, items: rows.map(({ id: _id, held: _held, ...row }) => row) }
}

type ItemStages =
  { objectives?: { kind?: string | null; itemId?: number | null }[] | null }[] | null | undefined

const objectiveItems = (stages: ItemStages, kind: string): number[] =>
  (stages ?? []).flatMap((stage) =>
    (stage.objectives ?? []).flatMap((objective) =>
      objective.kind === kind && objective.itemId != null ? [objective.itemId] : [],
    ),
  )

/** Los objetos de DofusDB que una misión se queda: los de sus objetivos «bring». */
export const broughtItems = (stages: ItemStages) => objectiveItems(stages, 'bring')

/** Los que solo hay que enseñar: los de sus objetivos «show» que ninguno «bring» se queda. */
export function shownItems(stages: ItemStages): number[] {
  const brought = new Set(broughtItems(stages))
  return objectiveItems(stages, 'show').filter((item) => !brought.has(item))
}

/** Un objeto de «Necesitarás» con su ID de Payload y si basta con tenerlo (onlyHeld). */
export type GuideItemNeed = NeedItem & { id: number; held: boolean }

/**
 * Los objetos que pide UNA guía, contados exactamente como «Necesitarás en total» la cuenta sola
 * (totalNeeds con esa guía): los que enlaza sin los de misión que DofusDB marca, las notas que
 * nombran un objeto del catálogo, la cantidad de la nota sobre la enlazada, lo que Torre
 * ocultó fuera y el paréntesis como detalle. Cada fila lleva el ID de Payload del objeto y
 * `held`, para que quien junte varias misiones sepa si suma o toma la mayor petición. `brought`
 * son los objetos de DofusDB que esa misión se queda (sus objetivos «bring»).
 */
export function guideItemNeeds(
  guide: GuideRef,
  noteItems: Map<string, NoteItemDoc>,
  brought: Set<number>,
): GuideItemNeed[] {
  return countNeeds([guide], noteItems, new Map(), brought).rows
}

function countNeeds(
  guides: GuideRef[],
  noteItems: Map<string, NoteItemDoc>,
  dungeonBosses: Map<string, MediaRef>,
  brought: Set<number>,
): { needs: AchievementNeeds; rows: GuideItemNeed[] } {
  const notes = new Map<string, NoteTally>()
  const items = new Map<number, ItemTally>()
  guides.forEach((guide, index) => {
    for (const { note, inBlock } of noteLines(guide.needs?.notes)) {
      // Con y sin cantidad no se mezclan: «1 x Combate» y «Combate» son filas distintas. Ni
      // dentro y fuera de un bloque: la de dentro es texto.
      const key = `${inBlock ? 'b' : 'o'}${note.quantity == null ? '-' : '#'}${needKey(note.label) || note.label}`
      let same = notes.get(key)
      if (!same) notes.set(key, (same = { note, inBlock, asked: new Map() }))
      if (note.quantity != null) add(same.asked, index, note.quantity)
    }
  })
  guides.forEach((guide, index) => {
    for (const { item, quantity } of neededItems(guide.needs as LinkedNeeds | null)) {
      if (hiddenByTorre(item)) continue
      let known = items.get(item.id)
      if (!known) {
        const { dofusId, superTypeId } = item
        known = {
          id: item.id,
          item: gameItem(item),
          dofusId,
          superTypeId,
          linked: new Map(),
          noted: new Map(),
          details: new Set(),
        }
        items.set(item.id, known)
      }
      add(known.linked, index, quantity)
    }
  })
  const itemByName = new Map([...items.values()].map((entry) => [needKey(entry.item.name), entry]))
  // Los objetos que alguna nota nombra, por la misma clave que junta las notas:
  // si «1 x Piedra de alma mediana» y «2 x piedra de alma mediana» se juntan en una fila,
  // esa fila es el objeto venga primero la exacta o la otra.
  const namedByKey = new Map([...noteItems].map(([name, doc]) => [needKey(name), doc]))
  const needs: AchievementNeeds = { items: [], tasks: [], others: [] }
  for (const { note, inBlock, asked } of notes.values()) {
    const { quantity, label } = note
    // La nota entera y, con paréntesis, el objeto sin él (noteItemName): como en la guía.
    // Dentro de un bloque no nombra ningún objeto.
    const { name, detail } = noteItemName(label)
    const candidates = inBlock ? [] : detail ? [{ name: label }, { name, detail }] : [{ name }]
    let target: ItemTally | undefined
    let targetDetail: string | undefined
    for (const candidate of candidates) {
      const key = needKey(candidate.name)
      const linked = quantity == null ? undefined : itemByName.get(key)
      const found = linked ? undefined : namedByKey.get(key)
      // Un objeto que Torre ocultó no sale: su nota queda como texto.
      const named = found && !hiddenByTorre(found) ? found : undefined
      if (named && !items.has(named.id)) {
        items.set(named.id, {
          id: named.id,
          item: gameItem(named),
          dofusId: named.dofusId,
          superTypeId: named.superTypeId,
          linked: new Map(),
          noted: new Map(),
          details: new Set(),
        })
      }
      target = linked ?? (named && items.get(named.id))
      if (target) {
        targetDetail = 'detail' in candidate ? candidate.detail : undefined
        break
      }
    }
    if (target) {
      if (targetDetail) target.details.add(targetDetail)
      // Una cantidad pedida cuenta siempre, aunque otra guía nombrara antes el objeto sin
      // ella: el resultado no depende del orden de las guías.
      for (const [guide, quantity] of asked) add(target.noted, guide, quantity)
      continue
    }
    const row = { ...(quantity != null && { quantity: sum(asked.values()) }), label }
    if (isDungeonNote(label)) {
      const boss = icon(dungeonBosses.get(needKey(label)))
      needs.tasks.push({ ...row, kind: 'dungeon', ...(boss && { boss }) })
    } else if (note.combat) needs.tasks.push({ ...row, kind: 'combat' })
    else needs.others.push(row)
  }
  const rows = [...items.values()].map((tally): GuideItemNeed => {
    const asks = guideAsks(tally)
    const detail = tally.details.size > 0 ? [...tally.details].join('; ') : undefined
    const held = onlyHeld(tally, brought)
    const row: GuideItemNeed = {
      id: tally.id,
      held,
      item: tally.item,
      ...(detail && { detail }),
      ...(tally.superTypeId === QUEST_ITEM_SUPER_TYPE_ID && { quest: true as const }),
    }
    if (asks.length === 0) return row
    return { ...row, quantity: held ? Math.max(...asks) : sum(asks) }
  })
  return { needs, rows }
}

function groupItem(doc: SiblingDoc, currentId: number): GroupItem {
  const current = doc.id === currentId
  const disabled = doc.state !== 'published'
  const levels = levelRange(
    (doc.quests ?? []).map((row) => {
      const known = (row.quests ?? []).flatMap((quest) => shown(quest)?.levelMin ?? [])
      return known.length ? Math.min(...known) : null
    }),
  )
  const achievement = shown(doc.achievement)
  const asset = icon(achievement?.icon)
  const quests = (doc.quests ?? []).length
  const objectives = quests ? 0 : objectiveNames(achievement?.objectives).length
  return {
    name: doc.name,
    ...(!current && !disabled && { href: `/${doc.slug}` }),
    current,
    disabled,
    ...(asset && { icon: asset }),
    quests,
    ...(objectives > 0 && { objectives }),
    ...(levels && { levels }),
  }
}

/** Las misiones de un logro en filas: una o varias alternativas (la misión de clase). */
export interface QuestRow<Q = QuestDoc> {
  name: string
  quests: Q[]
  /** Las pide todas, no una de ellas (asksAll). */
  all?: boolean
}

/**
 * Si una fila pide todas sus misiones: el juego las tiene en objetivos distintos, aunque Torre
 * las junte en una («El safari de almas» de Trofeo de caza). Las alternativas van en un solo
 * objetivo. Si falta alguna en el juego no se sabe, y la fila sigue siendo de alternativas.
 */
export function asksAll(
  ids: readonly number[],
  game: readonly GameQuestRow[] | null | undefined,
): boolean {
  if (ids.length < 2) return false
  const asked = (game ?? []).map((row) => {
    const own = new Set(rowQuestIds((row.quests ?? []).map(populated)))
    return ids.filter((id) => own.has(id))
  })
  return asked.every((own) => own.length < 2) && ids.every((id) => asked.flat().includes(id))
}

/** Las filas de misiones de una página de logro, con sus misiones pobladas. */
export function questRows(
  page: Pick<PageDoc, 'quests'> & {
    achievement?: Relation<{ quests?: GameQuestRow[] | null }>
  },
): QuestRow[] {
  const game = populated(page.achievement)?.quests
  return (page.quests ?? []).map((row) => {
    const quests = (row.quests ?? [])
      .map((quest) => shown(quest))
      .filter((q): q is QuestDoc => q !== null)
    return {
      name: row.name ?? '',
      quests,
      ...(asksAll(rowQuestIds(quests), game) && { all: true }),
    }
  })
}

/** Las misiones que una fila de logro pide juntas y si una sola guía publicada las explica. */
export interface SharedQuestSet {
  ids: readonly number[]
  oneGuide: boolean
}

/** Por misión de DofusDB, las que van con ella (readSharedQuests). La que va sola no está. */
export type SharedQuests = ReadonlyMap<number, SharedQuestSet>

/** Lo que marca la guía de una misión: también las otras que explica, si es la única guía. */
export function guideQuestIds(
  id: number,
  shared: SharedQuests | undefined,
): { questIds: number[]; allQuests?: true } {
  const set = shared?.get(id)
  return set?.oneGuide ? { questIds: [...set.ids], allQuests: true } : { questIds: [id] }
}

/** Si una fila de varias misiones es una de las que el juego pide enteras. */
export function isSharedRow(ids: readonly number[], shared: SharedQuests | undefined): boolean {
  const set = ids.length > 1 ? shared?.get(ids[0]!) : undefined
  return set?.ids.length === ids.length && ids.every((id) => set.ids.includes(id))
}

/**
 * La guía de una fila: la de su misión o, en una fila de alternativas, la única guía a la
 * que llevan (Torre escribe una para todas y la enlaza a una de ellas). Si llevan a varias,
 * ninguna: no se sabe cuál harás.
 */
function rowGuide(
  quests: QuestDoc[],
  guideByQuest: Map<number, { slug: string }>,
): { slug: string } | undefined {
  const slugs = new Set(quests.flatMap((quest) => guideByQuest.get(quest.id)?.slug ?? []))
  return slugs.size === 1 ? { slug: [...slugs][0]! } : undefined
}

/**
 * Las tarjetas de las misiones de un logro, en orden: el PNJ que da la misión, su nivel y
 * su título (el nombre que Torre dio a la fila, o el de la misión si no le dio ninguno), con
 * enlace si su guía está publicada. Una fila de alternativas es una tarjeta con el nombre de
 * la fila, el nivel más bajo y el enlace a su guía si todas llevan a la misma. Las comparte
 * la guía de Dofus.
 */
export function questCards(
  rows: QuestRow[],
  guideByQuest: Map<number, { slug: string }>,
  givers: AchievementPageData['givers'],
  /** El número de la primera fila: las de una vía siguen a las comunes. */
  first = 1,
): QuestCard[] {
  return rows.map((row, index): QuestCard => {
    const level = rowLevel(row.quests)
    const only = row.quests.length === 1 ? row.quests[0]! : null
    const guide = rowGuide(row.quests, guideByQuest)
    const npcId = only?.startPositions?.find((position) => position.npcId != null)?.npcId
    const giver = npcId != null ? icon(shown(givers.get(npcId))?.renderRight) : undefined
    const questIds = rowQuestIds(row.quests)
    return {
      position: first + index,
      ...(level && { level }),
      // El nombre que Torre dio a la fila manda; el de DofusDB, solo si la dejó vacía.
      title: row.name.trim() || only?.name || row.name,
      ...(guide && { href: `/${guide.slug}` }),
      ...(giver && { giver }),
      ...(questIds.length > 0 && { questIds }),
      ...(row.all && { allQuests: true }),
    }
  })
}

/** Las misiones de DofusDB de unas misiones, sin repetir: las que el progreso sabe marcar. */
export const rowQuestIds = (quests: readonly (Pick<QuestDoc, 'dofusId'> | null | undefined)[]) => [
  ...new Set(quests.flatMap((quest) => (quest?.dofusId != null ? [quest.dofusId] : []))),
]

/**
 * Las mismas tarjetas, y la que no tiene enlace lo toma de la guía de misión publicada que se
 * llama como ella (sin el «:» ni el «.» finales); nunca la propia página. Las que ya enlazan no
 * cambian.
 */
export function linkCardTitles<T extends { title: string; href?: string; kind?: string }>(
  cards: T[],
  titles: TitleLinks | undefined,
  except: string,
): T[] {
  if (!titles) return cards
  return cards.map((card) => {
    if (card.href || card.kind === 'link') return card
    // Solo una guía de misión: un logro o una guía de Dofus homónimos no son esa misión.
    const link = titles.exact(card.title, { except })
    return link && titles.kindOf(link.href) === 'quest' ? { ...card, href: link.href } : card
  })
}

/**
 * «Otros» de Necesitarás en total: la nota que es entera el título de una página publicada la
 * enlaza; sin cantidad, una frase enlaza los títulos de varias palabras que nombra.
 */
function linkNeedNotes(
  needs: AchievementNeeds,
  titles: TitleLinks | undefined,
  except: string,
): AchievementNeeds {
  if (!titles) return needs
  const others = needs.others.map((note) => {
    const link = titles.exact(note.label, { except })
    if (link) return { ...note, href: link.href }
    const segments = note.quantity == null ? titles.inline(note.label, { except }) : undefined
    return segments ? { ...note, segments } : note
  })
  return { ...needs, others }
}

/** «Niveles 15 a 25» de unas tarjetas, o nada. */
export const cardLevels = (cards: QuestCard[]) => levelRange(cards.map((card) => card.level))

/**
 * «Necesitarás en total» de una página de logro: lo que piden las guías publicadas de las
 * misiones sin alternativas (de la misión de clase no se sabe cuál harás). Lo usan la página
 * y el informe de mazmorras de `pnpm data:quests`, para que digan lo mismo.
 */
export function achievementNeeds(
  data: Pick<AchievementPageData, 'guides' | 'noteItems' | 'dungeonBosses'> & {
    page: Pick<PageDoc, 'quests'>
  },
): AchievementNeeds {
  return rowsNeeds(data, questRows(data.page))
}

/** «Necesitarás en total» de unas filas: lo que piden las guías de sus misiones sin alternativas. */
function rowsNeeds(
  data: Pick<AchievementPageData, 'guides' | 'noteItems' | 'dungeonBosses'>,
  rows: QuestRow[],
): AchievementNeeds {
  const guideByQuest = new Map(data.guides.map((guide) => [guide.questId, guide]))
  const single = rows.flatMap((row) => (row.quests.length === 1 ? [row.quests[0]!] : []))
  // Los objetos que alguna de esas misiones se queda (objetivo «bring» de DofusDB). Los que
  // solo se enseñan («show») no cuentan: el PNJ los devuelve.
  const brought = new Set(single.flatMap((quest) => broughtItems(quest.stages)))
  return totalNeeds(
    single.flatMap((quest) => guideByQuest.get(quest.id) ?? []),
    data.noteItems,
    data.dungeonBosses,
    brought,
  )
}

/** Las filas de un logro repartidas en sus vías (splitPaths). */
export interface PathSplit<Q = QuestDoc> {
  /** Las filas de antes de la división; sin vías, todas. */
  common: QuestRow<Q>[]
  /** Cada vía con sus filas desde la división, cada una con una sola misión si se reparte. */
  paths: { name: string; rows: QuestRow<Q>[] }[]
}

/**
 * Reparte las filas de un logro en sus vías (El monárquico: Traidor y No traidor). Una fila
 * con tantas misiones como vías se divide: la primera misión va a la primera vía, la segunda
 * a la segunda, y cada una lleva el nombre de su misión. La división empieza en la primera
 * de esas filas; las de antes son comunes y las de después que no se dividen (una misión, la
 * misión de clase) van en todas las vías. Con menos de dos vías con nombre, o sin una fila
 * que se divida, no hay vías.
 */
export function splitPaths<Q>(rows: QuestRow<Q>[], names: string[]): PathSplit<Q> {
  const splits = (row: QuestRow<Q>) => names.length >= 2 && row.quests.length === names.length
  const fork = rows.findIndex(splits)
  if (fork < 0) return { common: rows, paths: [] }
  return {
    common: rows.slice(0, fork),
    paths: names.map((name, index) => ({
      name,
      rows: rows
        .slice(fork)
        .map((row) => (splits(row) ? { name: '', quests: [row.quests[index]!] } : row)),
    })),
  }
}

/** Los nombres de las vías; una sin nombre anula todas, porque no se sabría cuál es cuál. */
export function pathNames(page: Pick<PageDoc, 'paths'>): string[] {
  const names = (page.paths ?? []).map((path) => path.name?.trim() ?? '')
  return names.every(Boolean) ? names : []
}

/**
 * Los Prerrequisitos que escribió Torre, cada fila con el enlace a su guía si un visitante la
 * ve (sin publicar llega sin poblar: sin enlace). Null si no escribió ninguna.
 */
function ownPrerequisites(
  page: PageDoc,
  titles?: TitleLinks,
): QuestHeaderData['prerequisites'] | null {
  const own = { except: `/${page.slug}` }
  const rows = (page.prerequisites ?? []).flatMap((row) => {
    const label = row.text?.trim()
    if (!label) return []
    const guide = populated(row.guide)
    if (guide) return [{ label, href: `/${guide.slug}`, quest: true }]
    // Con una guía elegida sin publicar, la fila espera a esa guía: no se busca otra.
    if (row.guide != null) return [{ label, quest: true }]
    // Sin guía elegida: la página publicada que nombra la fila, entera o dentro de ella.
    const found = prerequisiteLink(titles, label, own)
    return [{ label, ...(found ?? { quest: false }) }]
  })
  return rows.length ? rows : null
}

/**
 * Lo que pide en el juego un logro sin misiones (los de Alineamiento: «Alineamiento 10»,
 * «Nivel 30»): la descripción de DofusDB y sus objetivos en orden. Null si no da ninguno.
 */
function achievementObjectives(
  achievement: {
    description?: string | null
    objectives?: { name?: string | null }[] | null
  } | null,
): AchievementObjectives | null {
  const items = objectiveNames(achievement?.objectives)
  if (items.length === 0) return null
  const description = achievement?.description?.trim()
  return { ...(description && { description }), items }
}

/** Lo que pinta la página de un logro. */
export function achievementPageView(data: AchievementPageData): AchievementPageView {
  const { page } = data
  const guideByQuest = new Map(data.guides.map((guide) => [guide.questId, guide]))
  const rows = questRows(page)
  const split = splitPaths(rows, pathNames(page))
  const ownQuests = new Set(rows.flatMap((row) => row.quests.map((quest) => quest.id)))

  // Prerrequisitos: los que escribió Torre; sin ellos, las misiones previas de fuera del
  // logro, sin repetir.
  const own = ownPrerequisites(page, data.titles)
  const prerequisites: QuestHeaderData['prerequisites'] = own ?? []
  const seen = new Set<number>()
  for (const quest of own ? [] : rows.flatMap((row) => row.quests)) {
    for (const previous of quest.prerequisites ?? []) {
      const doc = populated(previous)
      if (!doc?.name || ownQuests.has(doc.id) || seen.has(doc.id)) continue
      seen.add(doc.id)
      const guide = guideByQuest.get(doc.id)
      prerequisites.push(
        guide
          ? { label: doc.name, href: `/${guide.slug}`, quest: true }
          : { label: doc.name, quest: true },
      )
    }
  }

  const needs = linkNeedNotes(rowsNeeds(data, split.common), data.titles, `/${page.slug}`)

  const max = positive(page.rewards?.experience)
  const kamas = positive(page.rewards?.kamas)
  const items = linkRewardItems(
    (page.rewards?.items ?? []).flatMap(({ item, quantity }) => {
      const doc = shown(item)
      return doc?.name
        ? [{ item: gameItem(doc as { name: string; image?: Media | null }), quantity }]
        : []
    }),
    data.titles,
    `/${page.slug}`,
  )
  const rewards: QuestHeaderData['rewards'] = {
    ...(max && { xp: { max } }),
    ...(kamas && { kamas }),
    items,
    notes: [],
  }

  const self = `/${page.slug}`
  const quests = linkCardTitles(
    questCards(split.common, guideByQuest, data.givers),
    data.titles,
    self,
  )
  const paths = split.paths.map((path): QuestPath => {
    const cards = linkCardTitles(
      questCards(path.rows, guideByQuest, data.givers, split.common.length + 1),
      data.titles,
      self,
    )
    const pathLevels = levelRange(cards.map((card) => card.level))
    return {
      name: path.name,
      meta: [s.quests(cards.length), ...(pathLevels ? [pathLevels] : [])],
      quests: cards,
      needs: linkNeedNotes(
        rowsNeeds(data, [...split.common, ...path.rows]),
        data.titles,
        `/${page.slug}`,
      ),
    }
  })

  const achievement = populated(page.achievement)
  const objectives = rows.length ? null : achievementObjectives(achievement)

  const levels = levelRange(
    [...quests, ...paths.flatMap((path) => path.quests)].map((card) => card.level),
  )
  const points = positive(page.points)
  const meta = [
    // Un logro sin misiones no dice «0 misiones»: dice cuántos objetivos tiene, si los sabe.
    ...(rows.length ? [s.quests(rows.length)] : []),
    ...(objectives ? [s.objectives(objectives.items.length)] : []),
    ...(levels ? [levels] : []),
    ...(points ? [s.points(points)] : []),
  ]

  const group = populated(page.group)
  const siblings = group ? data.siblings.map((doc) => groupItem(doc, page.id)) : []
  const at = siblings.findIndex((item) => item.current)

  const countsFor = (achievement?.countsFor ?? []).flatMap((meta): CountsFor[] => {
    if (!meta.name) return []
    const asset = icon(meta.icon)
    const metaPoints = positive(meta.points)
    return [
      {
        name: meta.name,
        ...(metaPoints && { points: metaPoints }),
        achievements: meta.achievements ?? 0,
        ...(asset && { icon: asset }),
      },
    ]
  })

  const breadcrumb = buildBreadcrumb(
    metalogroParents(group),
    { name: page.name, href: `/${page.slug}` },
    data.siteUrl,
  )

  const pageIcon = icon(shown(page.achievement)?.icon)
  return {
    title: page.name,
    ...(pageIcon && { icon: pageIcon }),
    meta,
    facts: { prerequisites, rewards },
    needs,
    quests,
    paths,
    objectives,
    group: group ? { name: group.name, items: siblings } : null,
    previous: at > 0 ? siblings[at - 1]! : null,
    next: at >= 0 && at < siblings.length - 1 ? siblings[at + 1]! : null,
    countsFor,
    breadcrumb,
  }
}

/** Los primeros padres de las migas: el índice y el metalogro, que es su panel en el índice. */
function metalogroParents(group: { name: string; slug: string } | null) {
  return [
    { name: s.index, href: METALOGROS_PATH },
    ...(group ? [{ name: group.name, href: metalogroHref(group.slug) }] : []),
  ]
}

/**
 * Las migas: solo los padres, porque el h1 nombra la página; la página actual va en el
 * JSON-LD. Un enlace del sitio («/la-ocasion…») va con el origen en el JSON-LD.
 */
export function buildBreadcrumb(
  parents: { name: string; href: string }[],
  current: { name: string; href: string },
  siteUrl: string,
): BreadcrumbData {
  const absolute = (href: string) => (href.startsWith('/') ? `${siteUrl}${href}` : href)
  return {
    parents,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [...parents, current].map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: absolute(crumb.href),
      })),
    },
  }
}

/**
 * Las migas de una guía: «Metalogros / Astrub / La ocasión hace al ladrón». Un logro En
 * preparación no tiene página, así que las migas acaban en el metalogro. Sin logro, null.
 */
export function guideBreadcrumb(
  found: Pick<GuideAchievement, 'page' | 'group'> | null,
  guide: { title: string; slug: string },
  siteUrl: string,
): BreadcrumbData | null {
  if (!found) return null
  const parents = [
    ...metalogroParents(found.group),
    ...(found.page.published ? [{ name: found.page.name, href: `/${found.page.slug}` }] : []),
  ]
  return buildBreadcrumb(parents, { name: guide.title, href: `/${guide.slug}` }, siteUrl)
}
