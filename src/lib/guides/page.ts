// De la guía guardada a lo que pintan los componentes de la página (DESIGN.md, Quest guide).
// Código puro, sin Payload ni React: la página carga la guía con depth 2 y esto decide qué
// se enseña. Lo que la guía y su misión no guardan (render del PNJ, zona, logro) no se inventa, y sin bloques
// Paso no hay pasos: la prosa nunca se parte en pasos aquí.

import type { GameItem, Monster, Quantity, RewardItem } from '@/components/game/types'
import type { CalloutVariant } from '@/components/ui/strings'
import type { ImageAsset } from '@/components/ui/types'
import type { Coordinates } from '@/lib/guides/coordinates'
import { corrected, hiddenByTorre, type Correction } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { seoOf, type SeoTexts } from '@/lib/seo/seo-texts'
import type { Media, RichTextBlock } from '@/payload-types'

import { formatThousands, neededItems, QUEST_ITEM_SUPER_TYPE_ID } from './format'
import type { NoteItemDoc } from '@/lib/achievements/page'

import {
  isDungeonNote,
  isItemNote,
  needKey,
  needNote,
  type NeedNote,
  noteItemName,
  noteItemNames,
  noteLines,
  rowText,
} from './need-notes'
import type { GuideStart } from './step-nav'
import { withoutEmptySteps } from './step-template'
import { guideStrings } from './strings'
import { prerequisiteLink, type TitleLinks, type TitleSegment } from '@/lib/site/title-links'
import type { LinkedLevelRewards, LinkedRewards, LinkedNeeds } from './summary'
import { type TableBlockDoc, type TableView, tableView } from './table'

export { needNote, type NeedNote } from './need-notes'

/** El estado de Lexical de un campo richText. */
export type RichTextState = RichTextBlock['content']

/** Una relación de Payload: el ID sin poblar, el documento poblado o nada. */
type Relation<T> = number | T | null | undefined

interface GuideQuest {
  id: number
  /** La clave de la misión en el progreso (QUEST-1): la de DofusDB, no la de Payload. */
  dofusId?: number | null
  name?: string | null
  levelMin?: number | null
  repeats?: 'daily' | 'weekly' | null
  correction?: Correction | null
  zone?: string | null
  achievement?: {
    dofusId?: number | null
    name?: string | null
    slug?: string | null
    position?: number | null
    total?: number | null
  } | null
  prerequisites?: Relation<{ id: number; dofusId?: number | null; name?: string | null }>[] | null
  startPositions?: { npcId?: number | null }[] | null
  rewards?: (LinkedRewards & { experienceMin?: number | null }) | null
}

/** El PNJ que da la misión, de la colección npcs con sus renders poblados. */
export interface GiverDoc {
  name?: string | null
  renderRight?: number | Media | null
  renderLeft?: number | Media | null
  correction?: Correction | null
}

type ContentBlockDoc =
  | { blockType: 'richText'; id?: string | null; content: RichTextState }
  | { blockType: 'image'; id?: string | null; image: number | Media; caption?: string | null }
  | { blockType: 'video'; id?: string | null; url: string; title?: string | null }
  | { blockType: 'callout'; id?: string | null; variant: CalloutVariant; content: RichTextState }
  | {
      blockType: 'fight'
      id?: string | null
      monsters?: { monster: Relation<MonsterDoc>; quantity: number }[] | null
    }
  | TableBlockDoc

/** Un monstruo de DofusDB, con su imagen importada si ya está. */
interface MonsterDoc {
  id: number
  name?: string | null
  image?: number | Media | null
  correction?: Correction | null
}

/** Un paso: coordenadas si las tiene y sus propios bloques (DESIGN.md, Steps). */
type StepBlockDoc = {
  blockType: 'step'
  id?: string | null
  x?: number | null
  y?: number | null
  body?: ContentBlockDoc[] | null
}

export type BodyBlockDoc = ContentBlockDoc | StepBlockDoc

/** Lo que la página lee de una guía de quest-guides; QuestGuide encaja. */
export interface GuideDoc {
  title: string
  slug: string
  quest?: Relation<GuideQuest>
  summary?: {
    prerequisites?: string | null
    rewards?: string | null
    needs?: { items?: LinkedNeeds['items']; notes?: string | null }
    /**
     * Las recompensas que escribió Torre: cada una gana a la de DofusDB; la que deja vacía
     * la pone DofusDB. Un 0 quita la cifra.
     */
    rewardExperience?: number | null
    rewardExperienceMin?: number | null
    rewardKamas?: number | null
    rewardItems?: LinkedRewards['items']
    /** Sus tramos de nivel: con dos o más, ganan a los de DofusDB y a las cifras sueltas. */
    rewardLevels?: LinkedLevelRewards[] | null
    /** Lo que no es XP, kamas ni objeto (emotes, títulos), una línea cada una. */
    rewardNotes?: string | null
    startNpc?: string | null
    startX?: number | null
    startY?: number | null
    /** La zona y el nivel que escribió Torre: ganan a los de DofusDB. */
    zone?: string | null
    level?: number | null
  }
  body?: BodyBlockDoc[] | null
  seo?: { metaTitle?: string | null; metaDescription?: string | null }
}

/** La guía publicada de una misión: los prerrequisitos que la tienen son enlaces. */
export interface QuestGuideLink {
  questId: number
  slug: string
}

/** Un bloque del cuerpo listo para su componente. */
export type GuideBlock =
  | {
      kind: 'richText'
      key: string
      content: RichTextState
      /** Su primera imagen subida es la primera imagen del cuerpo: va con prioridad. */
      priorityImage?: true
    }
  | {
      kind: 'image'
      key: string
      image: ImageAsset
      alt: string
      caption?: string
      /**
       * La primera captura: mientras la cabecera no tiene arte, en el móvil cae en la
       * primera pantalla y es la LCP. Con el arte, la LCP será la cabecera.
       */
      priority: boolean
      /**
       * Las coordenadas que van sobre la captura, sacadas de la prosa de encima al pintarla
       * (coordinatesOverShots); nunca se guardan.
       */
      coordinates?: Coordinates
    }
  | { kind: 'video'; key: string; url: string; title: string }
  /** Un combate: los monstruos con su cantidad (DESIGN.md, Monster chip and fight block). */
  | { kind: 'fight'; key: string; monsters: Quantity<Monster>[] }
  | {
      kind: 'callout'
      key: string
      variant: CalloutVariant
      content: RichTextState
      priorityImage?: true
    }
  /** Una tabla de Torre (DESIGN.md, Table block). */
  | ({ kind: 'table'; key: string } & TableView)

/** La misión de la guía como la guarda el progreso (su ID de DofusDB), o null sin misión. */
export function questDofusId(guide: Pick<GuideDoc, 'quest'>): number | null {
  return linkedQuest(guide)?.dofusId ?? null
}

/** La misión enlazada, con lo que Torre corrigió de ella (nombre y nivel). */
function linkedQuest(guide: Pick<GuideDoc, 'quest'>): GuideQuest | null {
  return guide.quest && typeof guide.quest === 'object' ? corrected(guide.quest) : null
}

/** Las líneas no vacías de un texto del resumen. */
function lines(text: string | null | undefined): string[] {
  return (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

// Para casar una línea de Requiere con el nombre de una misión: sin punto final ni mayúsculas.
function comparable(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[.…]+$/, '')
    .trim()
    .toLocaleLowerCase('es')
}

function positive(value: number | null | undefined): number | undefined {
  return value && value > 0 ? value : undefined
}

/** El nivel del subtítulo: el mínimo de la misión enlazada (DESIGN.md, Quest header). */
export function guideLevel(guide: Pick<GuideDoc, 'quest' | 'summary'>): number | undefined {
  // El nivel que escribió Torre gana al de DofusDB.
  return positive(guide.summary?.level) ?? positive(linkedQuest(guide)?.levelMin)
}

/** La zona del subtítulo: la que escribió Torre gana a la de DofusDB. */
export function guideZone(guide: Pick<GuideDoc, 'quest' | 'summary'>): string | undefined {
  return guide.summary?.zone?.trim() || linkedQuest(guide)?.zone?.trim() || undefined
}

/** El ID de DofusDB del PNJ que da la misión: el de su primera posición de inicio. */
export const startNpcId = (
  quest: { startPositions?: { npcId?: number | null }[] | null } | null | undefined,
): number | null => quest?.startPositions?.find((position) => position.npcId != null)?.npcId ?? null

export const questGiverId = (guide: GuideDoc): number | null => startNpcId(linkedQuest(guide))

/** El logro de la misión enlazada y su posición en él: la página busca la siguiente. */
export function guideAchievement(
  guide: GuideDoc,
): { dofusId?: number | null; position?: number | null } | null {
  return linkedQuest(guide)?.achievement ?? null
}

/** Las misiones previas pobladas: la página busca cuáles tienen guía publicada. */
export function prerequisiteQuestIds(guide: GuideDoc): number[] {
  return (linkedQuest(guide)?.prerequisites ?? []).flatMap((quest) =>
    quest && typeof quest === 'object' ? [quest.id] : [],
  )
}

/**
 * Un objeto o monstruo como lo pinta la página: su nombre y, si ya se importó, su icono, con
 * lo que Torre corrigió encima.
 */
export function gameItem(doc: {
  name?: string | null
  image?: number | Media | null
  correction?: Correction | null
}): GameItem {
  const shown = corrected(doc)
  const icon = mediaImageAsset(shown.image)
  return { name: shown.name ?? '', ...(icon && { icon }) }
}

/** Los objetos con nombre que no ocultó Torre, listos para sus filas. */
function shownItems(items: NonNullable<LinkedRewards['items']>): Quantity<GameItem>[] {
  return items.flatMap(({ item, quantity }) =>
    item && typeof item === 'object' && item.name && !hiddenByTorre(item)
      ? [{ item: gameItem(item), quantity }]
      : [],
  )
}

/** Los objetos de Recompensas, con nombre, en el orden en que Torre los lista (al revés que DofusDB). */
function rewardItems(guide: GuideDoc): Quantity<GameItem>[] {
  // Las de Torre van en su orden; las de DofusDB, al revés, como las lista él.
  const own = guide.summary?.rewardItems ?? []
  return shownItems(own.length ? own : [...(linkedQuest(guide)?.rewards?.items ?? [])].reverse())
}

/**
 * Los tramos de nivel de Recompensas: los de Torre si escribió dos o más; si no escribió
 * ninguno, los de DofusDB, con sus objetos en el orden de Torre. Con menos de dos, nada: la
 * misión da lo mismo a todos los niveles y van las cifras de siempre.
 */
function rewardLevels(guide: GuideDoc): RewardLevel[] | undefined {
  const own = guide.summary?.rewardLevels ?? []
  const fromQuest = !own.length
  const tiers = fromQuest ? (linkedQuest(guide)?.rewards?.byLevel ?? []) : own
  if (tiers.length < 2) return undefined
  return tiers.map((tier) => {
    const xp = positive(tier.experience)
    const kamas = positive(tier.kamas)
    const items = tier.items ?? []
    return {
      levelMin: tier.levelMin,
      levelMax: tier.levelMax,
      ...(xp && { xp }),
      ...(kamas && { kamas }),
      items: shownItems(fromQuest ? [...items].reverse() : items),
    }
  })
}

/**
 * Los nombres de objeto que pueden decir unas notas de Recompensas, para buscarlos en el
 * catálogo (readNoteItems): cada línea con su paréntesis y sin él. A diferencia de
 * Necesitarás, aquí no hay bloques: una recompensa no presenta a las siguientes.
 */
export function rewardNoteNames(...texts: (string | null | undefined)[]): string[] {
  return rewardLineNames(texts.flatMap(lines))
}

/** Lo mismo que rewardNoteNames, de líneas ya partidas (las de un texto enriquecido). */
export function rewardLineNames(rows: string[]): string[] {
  const names = new Set<string>()
  for (const row of rows) {
    const { label } = needNote(row.trim())
    if (!label) continue
    names.add(label)
    names.add(noteItemName(label).name)
  }
  return [...names]
}

/**
 * Las líneas de Recompensas que nombran un objeto del juego (noteItems por needKey, como
 * Necesitarás: con su cantidad aparte y el paréntesis tras el nombre) pasan a ser ese objeto,
 * con su icono, detrás de los que ya había. Uno que Torre ocultó se queda como nota. Si el
 * objeto ya era recompensa no suma otra fila: la cantidad de la nota, si la dice, gana a la
 * de la fila, como en Necesitarás, y su paréntesis va tras el nombre. Si otra nota ya puso
 * ese objeto con otra cantidad u otro paréntesis, la segunda sigue como nota, para no perder
 * lo que dice. taken[i] dice si la línea i ya es una fila.
 */
export function foldRewardNotes(
  rows: string[],
  noteItems: ReadonlyMap<string, NoteItemDoc>,
  rewards: RewardItem[],
): { items: RewardItem[]; taken: boolean[] } {
  const named = new Map([...noteItems].map(([name, doc]) => [needKey(name), doc]))
  const items = [...rewards]
  // Las filas que ya puso una nota, con lo que dijo: la siguiente del mismo objeto se compara.
  const noted = new Map<number, { quantity?: number; detail?: string }>()
  const taken = rows.map((row) => {
    const note = needNote(row.trim())
    const { name, detail } = noteItemName(note.label)
    const candidates = detail ? [{ name: note.label }, { name, detail }] : [{ name }]
    for (const candidate of candidates) {
      const doc = named.get(needKey(candidate.name))
      if (!doc || hiddenByTorre(doc)) continue
      const shown = gameItem(doc)
      const said = { quantity: note.quantity ?? undefined, detail: candidate.detail }
      const at = items.findIndex((existing) => needKey(existing.item.name) === needKey(shown.name))
      if (at >= 0) {
        const before = noted.get(at)
        if (before) return before.quantity === said.quantity && before.detail === said.detail
        noted.set(at, said)
        items[at] = {
          ...items[at]!,
          ...(said.quantity != null && { quantity: said.quantity }),
          ...(said.detail && { detail: said.detail }),
        }
        return true
      }
      noted.set(items.length, said)
      items.push({
        item: shown,
        ...(said.quantity != null && { quantity: said.quantity }),
        ...(said.detail && { detail: said.detail }),
      })
      return true
    }
    return false
  })
  return { items, taken }
}

/**
 * A cada objeto de recompensa cuyo nombre es el título entero de una página publicada, el
 * enlace a ella (nunca a la propia página: except).
 */
export function linkRewardItems(
  items: RewardItem[],
  titles: TitleLinks | undefined,
  except: string,
): RewardItem[] {
  if (!titles) return items
  return items.map((row) => {
    const page = titles.exact(row.item.name, { except })
    return page ? { ...row, href: page.href } : row
  })
}

/** El lugar de la misión en su logro: la misión 2 de 3. */
export interface AchievementPlace {
  position: number
  total: number
}

/**
 * Una nota de Necesitarás en la cabecera. Una nota de mazmorra (dice «mazmorra») lleva en su
 * hueco el jefe de la mazmorra que nombra (boss) o, si no nombra una sola, el icono de
 * mazmorra, como «Necesitarás en total» de la página de logro (DESIGN.md, Quest header).
 */
export type NeedRow = NeedNote & {
  dungeon?: true
  boss?: ImageAsset
  href?: string
  /** La frase con enlace en cada título publicado que nombra (sin cantidad). */
  segments?: TitleSegment[]
}

/**
 * Un objeto de Necesitarás en la cabecera. detail: lo que su nota decía entre paréntesis
 * («opcional», la receta), que va tras el nombre. Sin cantidad cuando lo nombra una nota que
 * no la dice: la fila no se la inventa. quest: es un objeto de misión (DofusDB super tipo 14)
 * que nombra una nota de Torre: va con su icono y cantidad, pero no se busca en el mercado,
 * así que su nombre no se copia.
 */
export type NeedItemRow = { item: GameItem; quantity?: number; detail?: string; quest?: true }

/**
 * Los nombres de objeto que pueden decir las notas de Necesitarás y de Recompensas de la guía
 * (noteItemNames, rewardNoteNames).
 */
export function guideNoteNames(guide: Pick<GuideDoc, 'summary'>): string[] {
  const { summary } = guide
  return [
    ...new Set([
      ...noteItemNames(summary?.needs?.notes),
      ...rewardNoteNames(summary?.rewardNotes, summary?.rewards),
    ]),
  ]
}

/**
 * Las notas de mazmorra de la guía, sin cantidad: las que se casan con una mazmorra
 * (readDungeonBosses) para poner su jefe en la cabecera.
 */
export function guideDungeonNotes(guide: Pick<GuideDoc, 'summary'>): string[] {
  return lines(guide.summary?.needs?.notes)
    .map((line) => needNote(line).label)
    .filter(isDungeonNote)
}

/** Lo que da la misión a un tramo de nivel: la XP y los kamas de su nivel más alto. */
export interface RewardLevel {
  levelMin: number
  levelMax: number
  xp?: number
  kamas?: number
  items: RewardItem[]
}

/** Datos de la cabecera de la guía (DESIGN.md, Quest header). */
export interface QuestHeaderData {
  /** El subtítulo: «Misión de {zona} - Nivel {n} - Misión {k} de {total}». */
  meta: {
    zone?: string
    level?: number
    achievement?: AchievementPlace
    /** Si la misión se repite, según el juego. */
    repeats?: 'daily' | 'weekly'
  }
  /**
   * El PNJ que da la misión: su nombre y dónde empieza, y su render cuando lo hay. Sin render
   * la cabecera lleva solo la línea «Empieza con».
   */
  giver?: { name: string; right?: ImageAsset; left?: ImageAsset; coordinates?: Coordinates }
  prerequisites: {
    label: string
    href?: string
    segments?: TitleSegment[]
    quest: boolean
    /** La misión de DofusDB de la fila, para marcarla si ya está hecha (QUEST-1). */
    questId?: number
  }[]
  needs: { items: NeedItemRow[]; notes: NeedRow[] }
  rewards: {
    /** La XP del nivel óptimo (min) a la del tope (max), si son distintas. */
    xp?: { min?: number; max: number }
    kamas?: number
    items: RewardItem[]
    /**
     * Un grupo por tramo de nivel, cuando la misión da otra cosa según el nivel: entonces no
     * hay XP, kamas ni objetos sueltos.
     */
    levels?: RewardLevel[]
    /**
     * Sus otras recompensas (emotes, títulos) o, sin ninguna recompensa en campos ni de
     * DofusDB, las líneas de su texto.
     */
    notes: string[]
    /** La página publicada que nombra una nota entera, por el texto de la nota. */
    noteLinks?: Record<string, string>
  }
}

/**
 * La cabecera de la guía: subtítulo, PNJ y las tres columnas (Prerrequisitos, Necesitarás,
 * Recompensas). Lo que falta no se pinta ni se inventa: sin logro no hay «Misión k de n»,
 * sin render no hay columna del PNJ (su nombre y coordenadas siguen en «Empieza con»). `linked` son las guías publicadas de las misiones previas. `place`
 * es el lugar de la misión en su página de logro, cuando la tiene: cuenta las misiones como
 * Torre (la de clase es una); sin ella, el de DofusDB. `noteItems` son los objetos del juego
 * que nombran sus notas (readNoteItems con guideNoteNames).
 */
export function questHeaderProps(
  guide: GuideDoc,
  linked: QuestGuideLink[],
  giverDoc?: GiverDoc | null,
  place?: AchievementPlace | null,
  dungeonBosses: ReadonlyMap<string, Media> = new Map(),
  noteItems: ReadonlyMap<string, NoteItemDoc> = new Map(),
  titles?: TitleLinks,
): QuestHeaderData {
  const quest = linkedQuest(guide)
  // La guía nunca se enlaza a sí misma.
  const own = { except: `/${guide.slug}` }
  const summary = guide.summary ?? {}

  const meta: QuestHeaderData['meta'] = {}
  const zone = guideZone(guide)
  if (zone) meta.zone = zone
  const level = guideLevel(guide)
  if (level) meta.level = level
  const achievement = quest?.achievement
  if (place) meta.achievement = place
  else if (achievement?.position && achievement.total) {
    meta.achievement = { position: achievement.position, total: achievement.total }
  }

  if (quest?.repeats) meta.repeats = quest.repeats

  // El nombre y la posición que escribió Torre mandan; DofusDB da el render y, si él no
  // escribió nombre, el del PNJ. Sin render, el PNJ sale solo como texto.
  let giver: QuestHeaderData['giver']
  // Un PNJ que Torre ocultó no se pinta: queda el nombre que él escribió en el resumen.
  const shownGiver = giverDoc && !hiddenByTorre(giverDoc) ? corrected(giverDoc) : null
  const giverName = summary.startNpc?.trim() || shownGiver?.name?.trim() || ''
  if (giverName) {
    const right = mediaImageAsset(shownGiver?.renderRight)
    const left = right && mediaImageAsset(shownGiver?.renderLeft)
    const coordinates =
      summary.startX != null && summary.startY != null
        ? { x: summary.startX, y: summary.startY }
        : undefined
    giver = {
      name: giverName,
      ...(right && { right }),
      ...(left && { left }),
      ...(coordinates && { coordinates }),
    }
  }

  const slugByQuest = new Map(linked.map((link) => [link.questId, link.slug]))
  const previous = (quest?.prerequisites ?? []).flatMap((prerequisite) =>
    prerequisite && typeof prerequisite === 'object' && prerequisite.name
      ? [
          {
            name: comparable(prerequisite.name),
            slug: slugByQuest.get(prerequisite.id),
            ...(prerequisite.dofusId != null && { questId: prerequisite.dofusId }),
          },
        ]
      : [],
  )
  const prerequisites = lines(summary.prerequisites).map((line) => {
    const match = previous.find((candidate) => candidate.name === comparable(line))
    const label = rowText(line)
    const questId = match?.questId !== undefined ? { questId: match.questId } : {}
    if (match?.slug) return { label, href: `/${match.slug}`, quest: true, ...questId }
    // DofusDB la conoce y no tiene guía publicada: es esa misión, no otra página con su nombre.
    if (match) return { label, quest: true, ...questId }
    // Sin la misión previa de DofusDB: el título de una página publicada, entero o dentro de la línea.
    return { label, ...(prerequisiteLink(titles, label, own) ?? { quest: false }) }
  })

  // Cada objeto de la lista por su id y por su nombre: los enlazados y los que salen de una nota.
  const rowById = new Map<number, NeedItemRow>()
  const neededShown: NeedItemRow[] = neededItems(summary.needs).flatMap(({ item, quantity }) => {
    if (hiddenByTorre(item)) return []
    const row: NeedItemRow = { item: gameItem(item), quantity }
    rowById.set(item.id, row)
    return [row]
  })
  const rowByName = new Map(neededShown.map((row) => [needKey(row.item.name), row]))
  // Solo los enlazados: dentro de un bloque (noteLines) se quita la nota que los repite, como
  // antes, pero nunca un ingrediente porque otra nota ya lo sacara como objeto.
  const linkedByName = new Map(rowByName)
  const named = new Map([...noteItems].map(([name, doc]) => [needKey(name), doc]))
  // Las filas cuya cantidad ya dijo una nota de Torre: otra nota que no casa no la cambia.
  const byNote = new Set<NeedItemRow>()
  // Si una fila de objeto (enlazada o nueva) cubre la nota: entonces no sale como nota.
  const asItem = (note: NeedNote): boolean => {
    const { name, detail } = noteItemName(note.label)
    const names = detail ? [{ name: note.label }, { name, detail }] : [{ name }]
    for (const candidate of names) {
      const key = needKey(candidate.name)
      // Una nota que repite un objeto de la lista ya sale con su icono (la importación copió
      // el texto de Torre y DofusDB trae los mismos objetos) y le deja su paréntesis. Si dice
      // otra cantidad, la de Torre gana a la enlazada, como su nivel gana al de DofusDB: una
      // sola fila, con la cantidad de la nota. Por id también: la nota puede nombrar con el
      // nombre de DofusDB un objeto que Torre corrigió.
      const doc = named.get(key)
      const row = rowByName.get(key) ?? (doc && rowById.get(doc.id))
      if (row) {
        // Otro paréntesis para el mismo objeto: la nota se queda para que se vea.
        if (candidate.detail && row.detail && row.detail !== candidate.detail) return false
        if (note.quantity != null) {
          // Dos notas del mismo objeto con cantidades que no casan: manda la primera y la
          // otra se queda para que se vea. Solo la enlazada cede ante una nota.
          if (byNote.has(row) && row.quantity != null && row.quantity !== note.quantity) {
            return false
          }
          row.quantity = note.quantity
          byNote.add(row)
        }
        if (candidate.detail) row.detail = candidate.detail
        return true
      }
      // Una nota que nombra un objeto del juego que la guía no enlaza (el arroz que se
      // entrega en un diálogo, no como objetivo de DofusDB) sale como ese objeto, con su
      // icono, como en «Necesitarás en total». Uno que Torre ocultó se queda como nota.
      // Uno de misión que DofusDB enlaza nunca sale (neededItems), pero si lo nombra Torre
      // sale con su icono y sin copia (quest): no se puede buscar en el mercado.
      if (!doc || hiddenByTorre(doc)) continue
      const added: NeedItemRow = {
        item: gameItem(doc),
        ...(doc.superTypeId === QUEST_ITEM_SUPER_TYPE_ID && { quest: true as const }),
        ...(note.quantity != null && { quantity: note.quantity }),
        ...(candidate.detail && { detail: candidate.detail }),
      }
      neededShown.push(added)
      byNote.add(added)
      rowById.set(doc.id, added)
      rowByName.set(key, added)
      rowByName.set(needKey(added.item.name), added)
      return true
    }
    return false
  }
  const noteRows = noteLines(summary.needs?.notes).flatMap(({ note, inBlock }): NeedRow[] => {
    const repeated = (inBlock ? linkedByName : rowByName).get(needKey(note.label))
    if (note.quantity != null && repeated?.quantity === note.quantity) {
      // Fuera de un bloque la nota dice la cantidad de la fila: otra que no case no la cambia.
      if (!inBlock) byNote.add(repeated)
      return []
    }
    if (!inBlock && isItemNote(note) && asItem(note)) return []
    // Con cantidad, solo un título entero: dentro de una receta daría falsos enlaces.
    const page = titles?.exact(note.label, own)
    const segments = !page && note.quantity == null ? titles?.inline(note.label, own) : undefined
    const linkedNote = page ? { ...note, href: page.href } : segments ? { ...note, segments } : note
    if (!isDungeonNote(note.label)) return [linkedNote]
    const boss = mediaImageAsset(dungeonBosses.get(needKey(note.label)))
    return [{ ...linkedNote, dungeon: true, ...(boss && { boss }) }]
  })
  const needs = { items: neededShown, notes: noteRows }

  // Una línea de Recompensas que nombra un objeto del juego sale como ese objeto, y los objetos
  // que se llaman como una página publicada enlazan a ella.
  const rewardLines = lines(summary.rewardNotes)
  const levels = rewardLevels(guide)
  const linkItems = (items: RewardItem[]) => linkRewardItems(items, titles, own.except)
  const withItems = (rows: string[], items: RewardItem[]) => {
    const folded = foldRewardNotes(rows, noteItems, items)
    return {
      items: linkItems(folded.items),
      notes: rows.filter((_, index) => !folded.taken[index]).map(rowText),
    }
  }
  const { items: rewardRows, notes } = withItems(rewardLines, levels ? [] : rewardItems(guide))
  const noteLinks = rewardNoteLinks(notes, titles, own.except)
  if (levels) {
    return {
      meta,
      ...(giver && { giver }),
      prerequisites,
      needs,
      rewards: {
        levels: levels.map((tier) => ({ ...tier, items: linkItems(tier.items) })),
        items: rewardRows,
        notes,
        ...noteLinks,
      },
    }
  }

  // La XP de Torre va con su mínima, nunca con la de DofusDB: serían dos cifras que no casan.
  const ownXp = summary.rewardExperience != null
  const max = positive(ownXp ? summary.rewardExperience : quest?.rewards?.experience)
  const min = positive(ownXp ? summary.rewardExperienceMin : quest?.rewards?.experienceMin)
  const kamas = positive(summary.rewardKamas ?? quest?.rewards?.kamas)
  const set = ownXp || summary.rewardKamas != null
  const rewards: QuestHeaderData['rewards'] =
    set || max || kamas || rewardRows.length || notes.length
      ? {
          ...(max && { xp: min && min < max ? { min, max } : { max } }),
          ...(kamas && { kamas }),
          items: rewardRows,
          notes,
          ...noteLinks,
        }
      : withItems(lines(summary.rewards), [])

  return { meta, ...(giver && { giver }), prerequisites, needs, rewards }
}

/** Las notas de Recompensas que son el título entero de una página publicada, con su enlace. */
function rewardNoteLinks(
  notes: string[],
  titles: TitleLinks | undefined,
  except: string,
): { noteLinks?: Record<string, string> } {
  const entries = notes.flatMap((note) => {
    const page = titles?.exact(note, { except })
    return page ? [[note, page.href] as const] : []
  })
  return entries.length > 0 ? { noteLinks: Object.fromEntries(entries) } : {}
}

type LexicalNode = { type?: string; value?: unknown; children?: LexicalNode[] }

/** Si un texto tiene una imagen subida que se pinta (con archivo y tamaño). */
function hasImage(content: RichTextState): boolean {
  const visit = (nodes: LexicalNode[] = []): boolean =>
    nodes.some(
      (node) =>
        (node.type === 'upload' && mediaImageAsset(node.value as Media | number) !== null) ||
        visit(node.children),
    )
  return visit(content.root.children as LexicalNode[])
}

/** Un paso de la guía listo para su componente (DESIGN.md, Steps). */
export interface GuideStep {
  key: string
  /** Solo con X e Y: si el texto no las nombra, un chip al principio del paso. */
  coordinates?: Coordinates
  blocks: GuideBlock[]
}

/**
 * El cuerpo partido como lo pinta la página: la prosa antes del primer paso, los pasos y
 * la prosa después del último. Sin pasos, todo el cuerpo es la entrada.
 */
export interface GuideContent {
  intro: GuideBlock[]
  steps: GuideStep[]
  outro: GuideBlock[]
}

/**
 * Los bloques del cuerpo, en orden, repartidos en entrada, pasos y cierre. Un bloque
 * suelto entre dos pasos se queda al final del paso anterior, para no cambiar el orden
 * de lectura. Una imagen sin archivo se salta; las que tienen sus variantes llevan
 * srcset. Un vídeo sin título usa el de la guía. La primera imagen en el orden del
 * documento, sea un bloque Imagen o una imagen dentro de un texto, y esté o no dentro de
 * un paso, va con prioridad, salvo con priority: false (un cuerpo que va debajo de otra
 * cosa, como el paso a paso de una guía de Dofus).
 */
export function guideContent(
  guide: Pick<GuideDoc, 'title' | 'body'>,
  { priority = true }: { priority?: boolean } = {},
): GuideContent {
  let firstImage = priority

  const toBlocks = (block: ContentBlockDoc, key: string): GuideBlock[] => {
    switch (block.blockType) {
      case 'richText':
      case 'callout': {
        const priority = firstImage && hasImage(block.content)
        if (priority) firstImage = false
        const extra = priority ? { priorityImage: true as const } : {}
        return block.blockType === 'richText'
          ? [{ kind: 'richText', key, content: block.content, ...extra }]
          : [{ kind: 'callout', key, variant: block.variant, content: block.content, ...extra }]
      }
      case 'video':
        return [
          {
            kind: 'video',
            key,
            url: block.url,
            title: block.title?.trim() || guideStrings.page.videoTitle(guide.title),
          },
        ]
      case 'fight': {
        const monsters = (block.monsters ?? []).flatMap(({ monster, quantity }) =>
          typeof monster === 'object' && monster?.name && !hiddenByTorre(monster)
            ? [{ item: gameItem(monster), quantity }]
            : [],
        )
        return monsters.length > 0 ? [{ kind: 'fight', key, monsters }] : []
      }
      case 'table': {
        const table = tableView(block)
        return table ? [{ kind: 'table', key, ...table }] : []
      }
      case 'image': {
        const image = mediaImageAsset(block.image)
        if (!image || typeof block.image !== 'object') return []
        const caption = block.caption?.trim()
        const priority = firstImage
        firstImage = false
        return [
          {
            kind: 'image',
            key,
            image,
            alt: block.image.alt?.trim() || caption || guide.title,
            ...(caption && { caption }),
            priority,
          },
        ]
      }
      default:
        return []
    }
  }

  // Un borrador puede traer huecos de la plantilla: se ven como en la página publicada.
  const body = withoutEmptySteps(guide.body ?? [])
  let lastStep = -1
  body.forEach((block, index) => {
    if (block.blockType === 'step') lastStep = index
  })

  const content: GuideContent = { intro: [], steps: [], outro: [] }
  body.forEach((block, index) => {
    const key = block.id ?? String(index)
    if (block.blockType !== 'step') {
      const blocks = toBlocks(block, key)
      const current = content.steps.at(-1)
      if (!current) content.intro.push(...blocks)
      else if (index > lastStep) content.outro.push(...blocks)
      else current.blocks.push(...blocks)
      return
    }
    const coordinates = block.x != null && block.y != null ? { x: block.x, y: block.y } : null
    content.steps.push({
      key,
      ...(coordinates && { coordinates }),
      blocks: (block.body ?? []).flatMap((inner, innerIndex) =>
        toBlocks(inner, inner.id ?? `${key}-${innerIndex}`),
      ),
    })
  })
  return content
}

/** El PNJ y las coordenadas de inicio del resumen; sin PNJ o sin las dos coordenadas, nada. */
export function guideStart(guide: GuideDoc): GuideStart | undefined {
  const summary = guide.summary
  const npc = summary?.startNpc?.trim()
  if (!npc || summary?.startX == null || summary.startY == null) return undefined
  return { npc, x: summary.startX, y: summary.startY }
}

/** La tarjeta de la siguiente misión del logro (DESIGN.md, Next quest card). */
export interface NextQuestCardData {
  title: string
  href: string
  level?: number
  /** El PNJ que la da y dónde está: el de su primera posición de inicio en DofusDB. */
  npc?: string
  coordinates?: Coordinates
  /** La primera captura de su guía. */
  art?: ImageAsset
  /** Quien la da, mirando al texto, y el paisaje de donde empieza: el final de la guía. */
  giver?: ImageAsset
  scene?: ImageAsset
}

/** La siguiente misión del logro, leída de quests. */
export interface NextQuestDoc {
  name?: string | null
  levelMin?: number | null
  correction?: Correction | null
  startPositions?: { npcName?: string | null; x?: number | null; y?: number | null }[] | null
}

/** Su guía publicada, con las imágenes del cuerpo pobladas. */
export interface NextGuideDoc {
  title: string
  slug: string
  body?: BodyBlockDoc[] | null
  summary?: { level?: number | null } | null
}

/** La primera imagen subida de un texto, en orden de lectura, que tiene archivo y tamaño. */
function richTextImage<T>(
  content: RichTextState | null | undefined,
  pick: (media: unknown) => T | undefined,
): T | undefined {
  const visit = (nodes: LexicalNode[] = []): T | undefined => {
    for (const node of nodes) {
      const found = (node.type === 'upload' ? pick(node.value) : undefined) ?? visit(node.children)
      if (found) return found
    }
    return undefined
  }
  return visit(content?.root?.children as LexicalNode[] | undefined)
}

/**
 * La primera imagen de un cuerpo en orden de lectura: un bloque Imagen o una imagen subida
 * dentro de un texto o un aviso, también dentro de los pasos. `pick` dice qué cuenta como
 * imagen: la página pide un archivo que se pueda pintar; el hook que caduca la caché, con la
 * fila sin poblar, el ID del archivo (src/collections/revalidate-guides.ts).
 */
export function firstBodyImage<T>(
  body: readonly BodyBlockDoc[] | null | undefined,
  pick: (media: unknown) => T | undefined,
): T | undefined {
  for (const block of body ?? []) {
    const image =
      block.blockType === 'image'
        ? pick(block.image)
        : block.blockType === 'richText' || block.blockType === 'callout'
          ? richTextImage(block.content, pick)
          : block.blockType === 'step'
            ? firstBodyImage(block.body, pick)
            : undefined
    if (image) return image
  }
  return undefined
}

/** La primera imagen del cuerpo que se puede pintar: la de la tarjeta de la misión siguiente. */
const firstImage = (body: BodyBlockDoc[] | null | undefined): ImageAsset | undefined =>
  firstBodyImage(body, (media) => mediaImageAsset(media as Media | number) ?? undefined)

/**
 * La tarjeta de la siguiente misión: solo si su guía está publicada (sin guía, null). Lo que
 * falta (nivel, PNJ, captura) no se inventa: la tarjeta va sin ello.
 */
export function nextQuestCard(
  quest: NextQuestDoc,
  guide: NextGuideDoc | null | undefined,
  { giver, scene }: { giver?: GiverDoc | null; scene?: ImageAsset | null } = {},
): NextQuestCardData | undefined {
  if (!guide) return undefined
  const level = positive(guide.summary?.level) ?? positive(corrected(quest).levelMin)
  const start = quest.startPositions?.find((position) => position.npcName?.trim())
  const coordinates = start?.x != null && start.y != null ? { x: start.x, y: start.y } : undefined
  const art = firstImage(guide.body)
  const render = giver && giverRender(giver)
  return {
    title: guide.title,
    href: `/${guide.slug}`,
    ...(level && { level }),
    ...(start?.npcName && { npc: start.npcName.trim() }),
    ...(coordinates && { coordinates }),
    ...(art && { art }),
    ...(render && { giver: render }),
    ...(scene && { scene }),
  }
}

/** El render de quien da la misión, mirando a la izquierda si lo hay; nada si Torre lo ocultó. */
function giverRender(doc: GiverDoc): ImageAsset | undefined {
  if (hiddenByTorre(doc)) return undefined
  const { renderLeft, renderRight } = corrected(doc)
  return mediaImageAsset(renderLeft) ?? mediaImageAsset(renderRight) ?? undefined
}

/** Título y descripción para buscadores; sin los de la guía, los del autorrelleno. */
export function guideSeo(guide: GuideDoc): SeoTexts {
  const experience = positive(linkedQuest(guide)?.rewards?.experience)
  return seoOf({
    override: guide.seo,
    fallbackTitle: guideStrings.seo.metaTitle(guide.title),
    fallbackDescription: guideStrings.seo.metaDescription({
      name: guide.title,
      level: guideLevel(guide) ?? null,
      experience: experience ? formatThousands(experience) : null,
    }),
  })
}
