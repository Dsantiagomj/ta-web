// Lo que pinta la página de una checklist (prototipo A): la checklist guardada y lo que
// enlaza, ya listo para los componentes. Sin Payload ni React: se prueba con datos sueltos.
//
// El texto de Torre se copia tal cual, tramo a tramo: solo se enlaza el nombre del logro que
// cita, sin cambiar una letra. Lo que la checklist no guarda no se pinta.
import type { ImageAsset } from '@/components/ui/types'
import { buildBreadcrumb, type BreadcrumbData } from '@/lib/achievements/page'
import { questParents, routePrerequisites } from '@/lib/derive/checklist'
import { questLevel, questPoints, stepWeights } from '@/lib/derive/weights'
import type { RichTextState } from '@/lib/guides/page'
import type { QuestObjectiveKind } from '@/lib/dofusdb/types'
import { dofusEgg } from '@/lib/dofus-guides/egg'
import { hiddenByTorre } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { legacyRoute, type LegacyRoute } from '@/lib/site/legacy'
import { fold } from '@/lib/text/fold'
import type { Checklist, DofusGuide, Item, Media, Quest } from '@/payload-types'

import type { TitleLinks } from '@/lib/site/title-links'
import {
  guideParts,
  mentionParts,
  titlePage,
  type MentionPart,
  type MentionTarget,
} from './mentions'
import type { CountedNeed } from './guide-needs'
import { openStops } from './open-stops'
import {
  prerequisiteLook,
  prerequisiteParts,
  type PrerequisiteIcon,
  type PrerequisiteParts,
} from './prerequisite-card'
import { soulStone, type SoulStone } from './soul-stones'
import type { SoulsReadData } from './souls'
import { objectiveText, type ObjectiveNames } from './objective-text'
import { populated, relationId, shown, type Relation } from './relations'
import { stepName, stepText } from './step-name'
import { stepPagePath, totalsPagePath } from './step-url'
import { checklistPageStrings as s, checklistStrings } from './strings'

type Step = NonNullable<Checklist['steps']>[number]
type Segment = NonNullable<Step['segments']>[number]
type Need = NonNullable<Step['needs']>[number]
type PrerequisiteNeed = NonNullable<NonNullable<Checklist['prerequisites']>['needs']>[number]
export type NeedCategory = NonNullable<Need['category']>
export type QuestKind = NonNullable<Step['quests']>[number]['kind']

/** Lo que lee la página: la checklist y los slugs de lo que enlaza (src/lib/checklists/queries.ts). */
export interface ChecklistData {
  checklist: Checklist
  /** El ID de cada misión con guía publicada y el slug de esa guía. */
  questGuides: Record<number, string>
  /** El ID de cada logro con página publicada y el slug de esa página. */
  achievementPages: Record<number, string>
  /** Los nombres citados en el texto de los pasos y los prerrequisitos que son misión o logro. */
  mentions: Record<string, MentionTarget>
  /** El icono de cada logro que cita un prerrequisito, por su nombre citado. */
  achievementIcons?: Record<string, Media>
  /** Las misiones donde para un «Detente aquí», con sus etapas. */
  stopQuests: Record<number, { stages?: Quest['stages'] }>
  /** Los nombres de lo que sus objetivos nombran por ID de DofusDB. */
  names: ObjectiveNames
  /** El nivel que da la guía de Torre de cada misión que lo da, por ID de la misión. */
  torreLevels: Record<number, number>
  /** Sus misiones y las que estas piden terminadas, por ID: lo que necesita el progreso. */
  questGraph: Record<number, QuestNode>
  /** Todas las checklists: «Hecha en la checklist del Dofus X». */
  checklists: ChecklistName[]
  /**
   * Los títulos de lo publicado: un nombre citado que la lectura no resolvió enlaza la página que
   * se llama así (src/lib/site/title-links.ts). Se añade al pintar, no viene de la caché.
   */
  titles?: TitleLinks
  /**
   * La checklist del Ocre, si algún paso captura un alma: su nombre, su página si la tiene y el
   * nivel de cada alma de los pasos, por el ID de DofusDB de su monstruo. Uno que no está no es
   * alma del Ocre.
   */
  captures?: { name: string; href?: string; levels: Record<number, number | null> }
  siteUrl: string
  /** Solo en una checklist de almas (el Ocre): lo que pinta su página (souls.ts). */
  souls?: SoulsReadData
}

/**
 * Un prerrequisito como tarjeta (prerequisite-card.ts): su clave de progreso, el texto de Torre
 * entero (el nombre de su casilla) y partido, su icono y la guía que nombra.
 */
export interface PrerequisiteRowView extends PrerequisiteParts {
  key: string
  text: string
  /** El logro, con su icono del juego si lo tiene; si no, el trofeo. */
  icon:
    Exclude<PrerequisiteIcon, { kind: 'achievement' }> | { kind: 'achievement'; image?: ImageAsset }
  href?: string
}

export interface QuestNode {
  dofusId: number
  levelMin: number | null
  startCriterion: string | null
  /** El ID de DofusDB de cada objetivo, en el orden aplanado de sus etapas. */
  objectives: number[]
  /** Lo que pide terminado antes de empezar, por ID de DofusDB. */
  prerequisites: number[]
}

export interface ChecklistName {
  id: number
  name: string
  /** Su id en silvestre-checklist («nebuloso»), si lo tiene. */
  legacyId: string | null
}

export { OBJECTIVE_REFERENCE, objectiveText, type ObjectiveNames } from './objective-text'

/** Un trozo de texto, o una misión o un logro citados (con su enlace si tienen página). */
export type TextPart = string | MentionPart

export interface SegmentView {
  kind: Segment['kind']
  parts: TextPart[]
}

/** Una línea de Torre dentro de una misión: dónde para (rojo) o lo que la retoma (verde). */
export interface RouteLine {
  at: number
  kind: 'stop' | 'resolve'
  text: string
}

export interface QuestRowView {
  /** Su clave en el progreso (questRowKey): el ID de DofusDB, o en negativo si es genérica. */
  dofusId: number
  name: string
  /** Una fila genérica: cuántas misiones valen. */
  anyOf?: number
  href?: string
  level?: number
  kind: QuestKind
  note?: string
  /** Solo en las misiones donde para el paso: sus objetivos y las líneas de Torre en su sitio. */
  route?: {
    objectives: { kind: QuestObjectiveKind; text: string }[]
    lines: RouteLine[]
    /** Las hijas del mismo paso que empiezan dentro de ella, en el objetivo donde empiezan. */
    kids?: { at: number; names: string[] }[]
  }
}

/** Una opción de una fila de Necesitarás: un objeto del juego o, si no lo es, su texto. */
export type NeedOptionView =
  | { kind: 'item'; key: string; name: string; icon?: ImageAsset; quantity: number }
  | { kind: 'label'; key: string; name: string; quantity: number }

/**
 * Una fila de Necesitarás: su primera opción y las demás («A o B»). `key` es su clave en lo
 * conseguido, como en silvestre-checklist: las claves de sus opciones (el ID de DofusDB del
 * objeto o «x:<texto>») unidas por «|», y «@<apartado>» si va en uno.
 */
export type NeedRowView = NeedOptionView & {
  alternatives?: NeedOptionView[]
  note?: string
  /** Su apartado dentro del grupo («Misión opcional»). */
  group?: string
  /** Se conserva al usarla: en los totales cuenta la mayor cantidad, no la suma. */
  reusable?: true
  /** Un Dofus que da un paso anterior: su número. Hecho ese paso, sale conseguido. */
  givenIn?: number
}

export interface NeedGroupView<Row = NeedRowView> {
  category: NeedCategory | null
  title: string
  rows: Row[]
}

/**
 * Una fila de Objetos: lo que piden los pasos sumado. `steps` son sus números (0: los
 * prerrequisitos) y `prerequisites`, los prerrequisitos que gastan lo de los prerrequisitos: se
 * gasta cuando están todos completos (o, sin ninguno, cuando lo están todos los de la checklist).
 */
export type TotalRowView = NeedRowView & { steps: number[]; prerequisites?: string[] }

export interface StepView {
  stepId: string
  n: number
  label: string
  /** La zona en la que Torre agrupa el paso («Anutropía»). */
  zone?: string
  /** El tramo de la lista que abre este paso («Nivel 1 a 20 · Incarnam»), si abre uno. */
  section?: StepSectionView
  segments: SegmentView[]
  hasStop: boolean
  hasResolve: boolean
  /** Los números de los pasos que cierra; y el del paso que lo cierra a él. */
  closes: number[]
  closedBy: number | null
  /** Los pasos cuyas misiones avanza sin terminarlas, y los que avanzan las suyas. */
  updates: number[]
  resumedIn: number[]
  icon?: ImageAsset
  banner?: ImageAsset
  figure?: { image?: ImageAsset; name?: string; role?: string }
  quests: QuestRowView[]
  needs: NeedGroupView[]
  /** Los jefes que se vencen en el paso, sin los que salen en `captures`. */
  bosses: { name: string; image?: ImageAsset }[]
  /** Las almas que se capturan en el paso para el Ocre, y su checklist. */
  captures?: { name: string; href?: string; souls: CaptureView[] }
  note: RichTextState | null
  /** El texto entero, sin acentos y en minúsculas, para el buscador de la isla. */
  search: string
}

/** Un alma que se captura en un paso, con la piedra que hace falta. */
export interface CaptureView {
  /** El ID de DofusDB de su monstruo: su clave en las almas del progreso. */
  id: number
  name: string
  image?: ImageAsset
  level: number | null
  stone: SoulStone
}

export interface StepSectionView {
  title: string
  intro?: string
}

/**
 * Los pasos en sus tramos, en orden: cada tramo empieza en el paso que lo abre y sigue hasta el
 * siguiente. Los pasos de antes del primero (o todos, sin tramos) van en uno sin título.
 */
export function stepSections(
  steps: StepView[],
): { section: StepSectionView | null; steps: StepView[] }[] {
  const groups: { section: StepSectionView | null; steps: StepView[] }[] = []
  for (const step of steps) {
    const last = groups.at(-1)
    if (step.section || !last) groups.push({ section: step.section ?? null, steps: [step] })
    else last.steps.push(step)
  }
  return groups.length ? groups : [{ section: null, steps: [] }]
}

/** El tramo que abre un paso: sin título no abre ninguno. */
function sectionOf(step: Step): StepSectionView | null {
  const title = step.section?.title?.trim()
  if (!title) return null
  const intro = step.section?.intro?.trim()
  return { title, ...(intro && { intro }) }
}

export type IslandQuest =
  [number, QuestKind] | [number, QuestKind, number] | [number, QuestKind, number, 1]

/**
 * La clave de una fila de misión en el progreso: el ID de DofusDB de su misión o, si es una fila
 * genérica (vale con cualquiera de varias), el de su primera misión en negativo, para no dar por
 * hecha ninguna de ellas en concreto.
 */
export function questRowKey(row: {
  quest: unknown
  label?: string | null
  alternatives?: unknown
}) {
  const quest = populated(row.quest as Relation<Quest>)
  if (!quest) return null
  const generic =
    Boolean(row.label) || (Array.isArray(row.alternatives) && row.alternatives.length > 0)
  return generic ? -quest.dofusId : quest.dofusId
}

/** Lo único que recibe la isla (plan, sección 3): la estructura, nunca los textos. */
export interface ChecklistIslandData {
  checklistId: number
  slug: string
  /** Cuándo cambió la checklist: la isla solo vuelve a empezar con una versión nueva. */
  version: string
  /** El sello del contenido con el que se pintó la página (./stamp.ts); lo pone la página. */
  stamp?: string
  /**
   * [stepId, número antiguo, [[ID de DofusDB de la misión, tipo, objetivo donde la deja a medias?,
   * 1 si la termina un paso posterior?]]]. Solo lleva objetivo lo que el paso deja a medias
   * (src/lib/checklists/open-stops.ts).
   */
  steps: [string, number | null, IslandQuest[]][]
  /** [stepId, stepIds que cierra]: los de sus «aquí se resuelve» y los que cierra sin verde. */
  closes: [string, string[]][]
  /** Las claves de los prerrequisitos: lo de los prerrequisitos se gasta al completarlos. */
  prerequisites: string[]
  /**
   * Las claves de lo conseguido con alternativas o apartado («7045|7047», «…@mision opcional»):
   * la migración solo trae las antiguas que son una de estas.
   */
  compositeKeys: string[]
  /** [stepId, misiones opcionales que termina ese paso (por su ID de DofusDB)]. */
  optionalDoneBy: [string, number[]][]
  /**
   * Las filas genéricas («Misión de clase»): su clave (el ID de su primera misión en negativo)
   * y todas las misiones que valen. La fila queda hecha con cualquiera.
   */
  anyOf: [number, number[]][]
  /** Las misiones que el juego termina solas: [misión, las que terminadas todas la terminan]. */
  completedBy: [number, number[]][]
  legacy: Checklist['legacy']
  /** Por paso, en orden: [su peso, lo que vale en él cada misión] (src/lib/derive/weights.ts). */
  weights: [number, number[]][]
  /** Los objetivos de cada misión, por su ID de DofusDB. */
  objectives: Record<number, number>
  /** Las misiones de la checklist que pide terminadas cada una, también a través de otras. */
  prereqs: Record<number, number[]>
  /** Madre → [[objetivo donde empiezan sus hijas, hijas]], las de un mismo paso. */
  parents: Record<number, [number, number[]][]>
  /** El nombre del Dofus de cada checklist, por su ID y por su id antiguo («nebuloso»). */
  checklists: Record<string, string>
  /** El ID de cada checklist con id antiguo, por ese id: lo que migra el progreso antiguo. */
  legacyIds: Record<string, number>
  /**
   * El nombre de cada misión que puede dar por hecha a otra o impedir que se desmarque un paso,
   * por su clave: lo dicen el candado de esa otra («la pide «X»») y el aviso del paso, y la fila
   * de «X» puede estar en un paso que aún no se abrió.
   */
  names: Record<number, string>
  /**
   * Lo que piden los pasos y los prerrequisitos, por su clave: [clave, los pasos que cuentan en
   * Objetos (0: los prerrequisitos), los prerrequisitos que lo gastan, los pasos que no cuentan,
   * los pasos que lo dan si es un Dofus del camino: hecho uno, sale conseguido].
   */
  items: [string, number[], string[], number[], number[]?][]
}

/** Un Dofus del camino: su huevo, su color y su guía si está publicada. */
export interface RoadDofusView {
  name: string
  color?: string
  egg?: ImageAsset
  href?: string
}

/** Un paso que da Dofus (el 190 del rush da dos). */
export interface RoadStopView {
  stepId: string
  n: number
  dofus: RoadDofusView[]
}

export interface ChecklistView {
  id: number
  slug: string
  name: string
  title: string
  description: string
  egg?: ImageAsset
  color?: string
  /**
   * El camino de Dofus: los pasos que dan Dofus, en orden. La franja los enseña todos; la de un
   * solo Dofus (el Silvestre) también, con los que da por el camino.
   */
  road?: RoadStopView[]
  /** Sin guía de Dofus (el rush, que los da todos), la cabecera enseña el siguiente del camino. */
  roadInHeader?: true
  breadcrumb: BreadcrumbData
  steps: StepView[]
  prerequisites: {
    intro: string | null
    groups: { title: string; rows: PrerequisiteRowView[] }[]
    count: number
    /** Los avisos de Torre (el Dofus Ocre, la orden de alineamiento). */
    notes: { title: string; text: string }[]
    /** Lo que piden, por grupo, cada fila con el prerrequisito que la gasta y su texto. */
    needs: NeedGroupView<NeedRowView & { prerequisite?: string; prerequisiteText?: string }>[]
    /** Si hay algo que enseñar: grupos, avisos u objetos. */
    shown: boolean
  }
  totals: NeedGroupView<TotalRowView>[]
  totalsCount: number
  /** Sin progreso, los pasos de «Tus próximos pasos» en Objetos: los cinco primeros que piden algo. */
  soonSteps: number[]
  island: ChecklistIslandData
}

const SOON_STEPS = 5

const DOFUS_INDEX_PATH = '/guias-dofus'
const CATEGORIES = Object.keys(checklistStrings.needCategories) as NeedCategory[]

const image = (value: Relation<Media>) => mediaImageAsset(populated(value)) ?? undefined

type NeedOption = Pick<Need, 'item' | 'label' | 'quantity'>

/**
 * Una opción de una fila: el objeto del juego o, si no lo es, su texto. Un objeto que ya no
 * existe (borrado de la base) no se pierde: sale como tal, con una clave de su ID guardado,
 * para no cambiar la de las demás opciones. Null solo sin objeto ni texto.
 */
function needOption(option: NeedOption): NeedOptionView | null {
  const quantity = option.quantity ?? 1
  // Un objeto que Torre ocultó no sale.
  if (hiddenByTorre(option.item)) return null
  const item = shown(option.item)
  const stored = relationId(option.item ?? null)
  if (!item?.name && stored !== null) {
    return { kind: 'label', key: `item:${stored}`, name: s.unknownItem, quantity }
  }
  if (item?.name) {
    const icon = image(item.image)
    return {
      kind: 'item',
      key: String(item.dofusId),
      name: item.name,
      ...(icon && { icon }),
      quantity,
    }
  }
  if (option.label) {
    const key = `x:${option.label.toLocaleLowerCase('es')}`
    return { kind: 'label', key, name: option.label, quantity }
  }
  return null
}

/** El apartado en la clave, como `slug` de build_resources.py: sin tildes ni signos, en minúsculas. */
export const groupKey = (group: string) =>
  group
    .replace(/’/g, "'")
    .normalize('NFKD')
    .replace(/[^\x00-\x7f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

type NeedLike = NeedOption & {
  alternatives?: NeedOption[] | null
  note?: string | null
  group?: string | null
  reusable?: boolean | null
}

function needRow(need: NeedLike): NeedRowView | null {
  const first = needOption(need)
  if (!first) return null
  const alternatives = (need.alternatives ?? []).flatMap((alt) => {
    const option = needOption(alt)
    return option ? [option] : []
  })
  const key =
    [first, ...alternatives].map((option) => option.key).join('|') +
    (need.group ? `@${groupKey(need.group)}` : '')
  return {
    ...first,
    key,
    ...(alternatives.length > 0 && { alternatives }),
    ...(need.note && { note: need.note }),
    ...(need.group && { group: need.group }),
    ...(need.reusable && { reusable: true as const }),
  }
}

/** Los Dofus del camino, por su ID de DofusDB: los pasos que los dan. */
function givenDofus(steps: Step[]): Map<string, number[]> {
  const given = new Map<string, number[]>()
  steps.forEach((step, index) => {
    for (const relation of step.dofus ?? []) {
      const guide = populated(relation as Relation<DofusGuide>)
      const id = populated(guide?.dofus as Relation<Item>)?.dofusId
      if (id != null) given.set(String(id), [...(given.get(String(id)) ?? []), index + 1])
    }
  })
  return given
}

/** Los pasos que dan alguna de las opciones de una fila de Necesitarás, por su clave. */
const givenSteps = (key: string, given: Map<string, number[]>) =>
  key
    .split('@')[0]
    .split('|')
    .flatMap((option) => given.get(option) ?? [])

/** El prerrequisito de un objeto de los prerrequisitos, si es uno de los que hay. */
const prerequisiteOf = (need: Need | PrerequisiteNeed, known: Set<string>) =>
  'prerequisite' in need && need.prerequisite && known.has(need.prerequisite)
    ? need.prerequisite
    : undefined

/** Las claves de los prerrequisitos de la checklist. */
const prerequisiteKeys = (checklist: Checklist) =>
  (checklist.prerequisites?.groups ?? []).flatMap((group) =>
    (group.rows ?? []).map((row) => row.key),
  )

const categoryTitle = (category: NeedCategory | null) =>
  category ? checklistStrings.needCategories[category] : s.otherNeeds

/**
 * Filas agrupadas por su grupo, en el orden de los grupos; dentro, en el de llegada. Con
 * `byGroup`, cada apartado («Misión opcional») va aparte, tras las filas sin apartado.
 */
function byCategory<Row extends { group?: string }>(
  rows: { category: NeedCategory | null; row: Row }[],
  byGroup = false,
): NeedGroupView<Row>[] {
  const order = [...CATEGORIES, null]
  return order.flatMap((category) => {
    const inGroup = rows.filter((entry) => entry.category === category).map((entry) => entry.row)
    if (!byGroup) {
      return inGroup.length ? [{ category, title: categoryTitle(category), rows: inGroup }] : []
    }
    const groups = [...new Set(inGroup.map((row) => row.group ?? ''))].sort((a, b) =>
      a === '' ? -1 : b === '' ? 1 : 0,
    )
    return groups.map((group) => ({
      category,
      title: group ? `${categoryTitle(category)} · ${group}` : categoryTitle(category),
      rows: inGroup.filter((row) => (row.group ?? '') === group),
    }))
  })
}

/** Las paradas de un tramo «detente aquí»: la suya y sus «más paradas». */
export function segmentStops(segment: Segment) {
  if (segment.kind !== 'stop') return []
  return [segment, ...(segment.more ?? [])]
}

/** Los IDs de las misiones donde para algún paso: las que llevan ruta en la página. */
export const stopQuestIds = (steps: Step[]) =>
  steps.flatMap((step) =>
    (step.segments ?? []).flatMap((segment) =>
      segmentStops(segment).flatMap((point) => {
        const id = relationId(point.quest ?? null)
        return id === null ? [] : [id]
      }),
    ),
  )

/**
 * Las líneas de Torre dentro de las misiones del paso, por misión (questStops de
 * silvestre-checklist). Sin verde, cada parada es dónde parar. Con verde, el rojo es dónde se
 * retoma y la línea es la verde (o su parte, `resumeLine`), salvo que otro paso lo cierre sin
 * que el verde deje parada propia; la parada que deja el verde (un «detente aquí» detrás del
 * «aquí se resuelve») y la que termina un paso posterior siguen en rojo.
 */
function routeLines(step: Step, closed: boolean): Map<number, RouteLine[]> {
  const segments = step.segments ?? []
  const resolveAt = segments.findIndex((segment) => segment.kind === 'resolve')
  const follows = resolveAt >= 0 && segments.some((s, i) => i > resolveAt && s.kind === 'stop')
  const redIsStop = resolveAt < 0 || (closed && !follows)
  const green = resolveAt >= 0 ? segments[resolveAt].text : ''
  const lines = new Map<number, RouteLine[]>()
  segments.forEach((segment, index) => {
    const follow = resolveAt >= 0 && index > resolveAt
    for (const point of segmentStops(segment)) {
      const quest = relationId(point.quest ?? null)
      if (quest === null) continue
      const stop = redIsStop || follow || Boolean(point.later)
      const line: RouteLine = stop
        ? { at: point.stopObjective ?? 0, kind: 'stop', text: point.line || segment.text }
        : { at: point.stopObjective ?? 0, kind: 'resolve', text: point.resumeLine || green }
      lines.set(quest, [...(lines.get(quest) ?? []), line])
    }
  })
  for (const list of lines.values()) list.sort((a, b) => a.at - b.at)
  return lines
}

/** Los pasos que cierra un paso: los de sus «aquí se resuelve» y los que cierra sin verde. */
export const closedSteps = (step: Step) => [
  ...(step.segments ?? []).flatMap((segment) =>
    segment.kind === 'resolve' ? (segment.closes ?? []) : [],
  ),
  ...(step.closes ?? []),
]

function flatObjectives(stages: Quest['stages'], names: ObjectiveNames) {
  return (stages ?? []).flatMap((stage) =>
    (stage.objectives ?? []).map((objective) => ({
      kind: objective.kind,
      text: objectiveText(objective.text, names),
    })),
  )
}

/** Las almas de un paso que pide el Ocre; un monstruo oculto o que no pide no sale. */
function stepCaptures(step: Step, ocre: ChecklistData['captures']): CaptureView[] {
  if (!ocre) return []
  return (step.captures ?? []).flatMap((relation): CaptureView[] => {
    const monster = shown(relation)
    if (!monster || !Object.hasOwn(ocre.levels, monster.dofusId)) return []
    const level = ocre.levels[monster.dofusId]
    const picture = image(monster.image)
    return [
      {
        id: monster.dofusId,
        name: monster.name,
        ...(picture && { image: picture }),
        level,
        stone: soulStone(level),
      },
    ]
  })
}

export function checklistView(data: ChecklistData): ChecklistView {
  const { checklist } = data
  // Sin enlazarse a sí misma.
  const titleFallback = { titles: data.titles, except: `/${checklist.slug}` }
  const island = islandData(data)
  const rawSteps = checklist.steps ?? []
  const given = givenDofus(rawSteps)
  const numberOf = new Map(rawSteps.map((step, index) => [step.stepId ?? '', index + 1]))
  const closedBy = new Map<string, number>()
  const resumedIn = new Map<string, number[]>()
  rawSteps.forEach((step, index) => {
    for (const closed of closedSteps(step))
      if (!closedBy.has(closed)) closedBy.set(closed, index + 1)
    for (const updated of step.updates ?? []) {
      resumedIn.set(updated, [...(resumedIn.get(updated) ?? []), index + 1])
    }
  })
  const numbers = (ids: string[]) =>
    ids.flatMap((id) => (numberOf.has(id) ? [numberOf.get(id) as number] : []))

  // El tramo en el que cae cada paso: el buscador también lo encuentra por su título.
  let currentSection: StepSectionView | null = null
  const steps = rawSteps.map((step, index): StepView => {
    const section = sectionOf(step)
    if (section) currentSection = section
    const segments = step.segments ?? []
    // El primer «detente aquí» con misión: uno que solo avisa no para ninguna.
    const stop = segments.find((segment) => segment.kind === 'stop' && segment.quest != null)
    const resolve = segments.find((segment) => segment.kind === 'resolve')
    const lines = routeLines(step, closedBy.has(step.stepId ?? ''))

    // Los logros del paso no tienen sección propia (la quitó Torre, 2026-11-14): solo enlazan
    // su nombre en el texto, si tienen página.
    const links = new Map(
      (step.achievements ?? []).flatMap((row) => {
        const achievement = populated(row.achievement)
        const slug = achievement?.name && data.achievementPages[achievement.id]
        return slug ? [[achievement.name!, slug] as const] : []
      }),
    )

    const quests = (step.quests ?? []).flatMap((row): QuestRowView[] => {
      const quest = populated(row.quest)
      if (!quest) return []
      const slug = data.questGuides[quest.id]
      const questLines = lines.get(quest.id) ?? []
      const objectives = questLines.length
        ? flatObjectives(data.stopQuests[quest.id]?.stages, data.names)
        : []
      const kids = (island.parents[questRowKey(row) ?? quest.dofusId] ?? []).flatMap(
        ([at, ids]) => {
          const names = ids.flatMap((id) => {
            const kid = (step.quests ?? []).find((other) => questRowKey(other) === id)
            const kidQuest = populated(kid?.quest)
            return kidQuest && kid?.kind !== 'take' ? [kidQuest.name] : []
          })
          return names.length ? [{ at, names }] : []
        },
      )
      const key = questRowKey(row) ?? quest.dofusId
      const generic = key < 0
      // La guía de su primera misión no es la de todas: una fila genérica enlaza la guía de misión
      // que se llama como ella («Misión de clase»), si la hay.
      const named = generic && row.label ? titlePage(row.label, titleFallback) : undefined
      const href = generic ? named?.kind === 'quest' && named.href : slug && `/${slug}`
      return [
        {
          dofusId: key,
          name: row.label || quest.name,
          // Con nombre pero sin más misiones, no hay «cualquiera» que decir.
          ...(generic && row.alternatives?.length && { anyOf: 1 + row.alternatives.length }),
          ...(href && { href }),
          ...(quest.levelMin != null && { level: quest.levelMin }),
          kind: row.kind,
          ...(row.note && { note: row.note }),
          ...(objectives.length > 0 && {
            route: { objectives, lines: questLines, ...(kids.length > 0 && { kids }) },
          }),
        },
      ]
    })

    const needs = byCategory(
      (step.needs ?? []).flatMap((need) => {
        const row = needRow(need)
        if (!row) return []
        const givenIn = givenSteps(row.key, given).find((from) => from <= index)
        return [{ category: need.category ?? null, row: { ...row, ...(givenIn && { givenIn }) } }]
      }),
      true,
    )

    const figure = step.figure
    const npc = shown(figure?.npc)
    // Lo que subió o escribió Torre manda; el PNJ de DofusDB llena lo que falta.
    const figureImage = image(figure?.image) ?? image(npc?.renderRight)
    const figureName =
      figure?.name?.trim() || npc?.name || populated(figure?.image)?.alt || undefined
    const icon = image(step.icon)
    const banner = image(step.banner)
    const n = index + 1
    const souls = stepCaptures(step, data.captures)
    const captured = new Set(souls.map((soul) => soul.id))

    return {
      stepId: step.stepId ?? '',
      n,
      label: stepName(step),
      ...(step.zone && { zone: step.zone }),
      ...(section && { section }),
      // Cada misión y logro citados, con su tipo y su enlace, en cualquier tramo.
      segments: segments.map((segment) => {
        // Sin poblar, la guía no se puede leer (sin publicar): el texto va sin enlace.
        const guideSlug = populated(segment.guide)?.slug
        return {
          kind: segment.kind,
          parts: guideSlug
            ? guideParts(segment.text, guideSlug)
            : mentionParts(segment.text, data.mentions, links, titleFallback),
        }
      }),
      hasStop: Boolean(stop),
      hasResolve: Boolean(resolve),
      closes: numbers(closedSteps(step)),
      closedBy: closedBy.get(step.stepId ?? '') ?? null,
      updates: numbers(step.updates ?? []),
      resumedIn: resumedIn.get(step.stepId ?? '') ?? [],
      ...(icon && { icon }),
      ...(banner && { banner }),
      ...((figureImage || figureName) && {
        figure: {
          ...(figureImage && { image: figureImage }),
          ...(figureName && { name: figureName }),
          ...(figure?.role && { role: figure.role }),
        },
      }),
      quests,
      needs,
      bosses: (step.bosses ?? []).flatMap((boss) => {
        const monster = shown(boss)
        // El que se captura ya sale con su piedra: no se repite.
        if (!monster || captured.has(monster.dofusId)) return []
        const picture = image(monster.image)
        return [{ name: monster.name, ...(picture && { image: picture }) }]
      }),
      ...(data.captures &&
        souls.length > 0 && {
          captures: {
            name: data.captures.name,
            ...(data.captures.href && { href: data.captures.href }),
            souls,
          },
        }),
      note: (step.note as RichTextState | null | undefined) ?? null,
      // Sus misiones también: con el nombre que les dio Torre y con el del juego.
      search: fold(
        [
          n,
          ...(currentSection ? [currentSection.title] : []),
          step.zone ?? '',
          ...(step.title ? [step.title] : []),
          stepText(step),
          ...(step.quests ?? []).flatMap((row) => [
            row.label ?? '',
            populated(row.quest)?.name ?? '',
          ]),
        ].join(' '),
      ),
    }
  })

  const totals = byCategory(
    totalRows(rawSteps, checklist.prerequisites?.needs ?? [], new Set(prerequisiteKeys(checklist))),
  )

  const guide = populated(checklist.dofusGuide)
  // Una guía en borrador no llega poblada a un visitante: no sale en el camino.
  const road = rawSteps.flatMap((step, index): RoadStopView[] => {
    const dofus = (step.dofus ?? []).flatMap((relation): RoadDofusView[] => {
      const found = populated(relation as Relation<DofusGuide>)
      if (!found) return []
      const egg = image(populated(found.dofus)?.image)
      return [
        {
          name: found.name,
          ...(found.color && { color: found.color }),
          ...(egg && { egg }),
          ...(found.state === 'published' && { href: `/${found.slug}` }),
        },
      ]
    })
    return dofus.length ? [{ stepId: step.stepId ?? '', n: index + 1, dofus }] : []
  })
  const publishedGuide = guide?.state === 'published' ? guide : null
  const egg = image(dofusEgg(guide))
  const groups = (checklist.prerequisites?.groups ?? []).flatMap((group) => {
    const rows = (group.rows ?? []).map(({ key, text }): PrerequisiteRowView => {
      const { icon, href } = prerequisiteLook(text, data.mentions, titleFallback)
      const art =
        icon.kind === 'achievement' ? image(data.achievementIcons?.[icon.name]) : undefined
      return {
        key,
        text,
        ...prerequisiteParts(text),
        icon:
          icon.kind === 'achievement' ? { kind: 'achievement', ...(art && { image: art }) } : icon,
        ...(href && { href }),
      }
    })
    return rows.length ? [{ title: group.title ?? '', rows }] : []
  })
  const title = s.title(checklist.name)
  const prerequisiteNotes = (checklist.prerequisites?.notes ?? []).map(({ title, text }) => ({
    title: title ?? '',
    text,
  }))
  const prerequisiteTexts = new Map(
    groups.flatMap((group) => group.rows.map((row) => [row.key, row.text] as const)),
  )
  const prerequisiteNeeds = byCategory(
    (checklist.prerequisites?.needs ?? []).flatMap((need) => {
      const row = needRow(need)
      if (!row) return []
      const key = prerequisiteOf(need, new Set(prerequisiteTexts.keys()))
      const text = key ? prerequisiteTexts.get(key) : undefined
      const prerequisite = key ? { prerequisite: key, ...(text && { prerequisiteText: text }) } : {}
      return [{ category: need.category ?? null, row: { ...row, ...prerequisite } }]
    }),
    true,
  )

  return {
    id: checklist.id,
    slug: checklist.slug,
    name: checklist.name,
    title,
    description: checklist.description || s.lead,
    ...(egg && { egg }),
    ...(road.length > 0 && { road, ...(!guide && { roadInHeader: true as const }) }),
    // Sin guía de Dofus (el rush, que los da todos), el de su tarjeta.
    ...((guide?.color || checklist.card?.color) && {
      color: (guide?.color || checklist.card?.color)!,
    }),
    breadcrumb: buildBreadcrumb(
      [
        { name: s.index, href: DOFUS_INDEX_PATH },
        ...(publishedGuide ? [{ name: publishedGuide.name, href: `/${publishedGuide.slug}` }] : []),
      ],
      { name: title, href: `/${checklist.slug}` },
      data.siteUrl,
    ),
    steps,
    prerequisites: {
      intro: checklist.prerequisites?.intro ?? null,
      groups,
      count: groups.reduce((sum, group) => sum + group.rows.length, 0),
      notes: prerequisiteNotes,
      needs: prerequisiteNeeds,
      shown: groups.length > 0 || prerequisiteNotes.length > 0 || prerequisiteNeeds.length > 0,
    },
    totals,
    totalsCount: totals.reduce((sum, group) => sum + group.rows.length, 0),
    soonSteps: soonSteps(totals),
    island,
  }
}

/**
 * Sin progreso, los pasos de «Tus próximos pasos»: los prerrequisitos (el 0) si piden algo y los
 * cinco primeros pasos que piden algo.
 */
function soonSteps(totals: NeedGroupView<TotalRowView>[]) {
  const all = new Set(totals.flatMap((group) => group.rows.flatMap((row) => row.steps)))
  const steps = [...all].filter((n) => n > 0).sort((a, b) => a - b)
  return [...(all.has(0) ? [0] : []), ...steps.slice(0, SOON_STEPS)]
}

/** Quién pide cada objeto, por su clave (ChecklistIslandData.items). */
function itemSteps(
  steps: Step[],
  prerequisiteNeeds: PrerequisiteNeed[],
  known: Set<string>,
): ChecklistIslandData['items'] {
  const items = new Map<string, { counted: Set<number>; pre: Set<string>; apart: Set<number> }>()
  const lists: (Need | PrerequisiteNeed)[][] = [
    prerequisiteNeeds,
    ...steps.map((step) => step.needs ?? []),
  ]
  lists.forEach((needs, n) => {
    for (const need of needs) {
      const key = needRow(need)?.key
      if (key === undefined) continue
      const item = items.get(key) ?? { counted: new Set(), pre: new Set(), apart: new Set() }
      items.set(key, item)
      if (need.countsInTotal === false) {
        item.apart.add(n)
        continue
      }
      item.counted.add(n)
      const pre = prerequisiteOf(need, known)
      if (pre) item.pre.add(pre)
    }
  })
  const dofus = givenDofus(steps)
  return [...items].map(([key, { counted, pre, apart }]): ChecklistIslandData['items'][number] => {
    const given = givenSteps(key, dofus)
    const uncounted = [...apart].filter((n) => !counted.has(n))
    return given.length
      ? [key, [...counted], [...pre], uncounted, given]
      : [key, [...counted], [...pre], uncounted]
  })
}

/** Lo que piden los prerrequisitos y todos los pasos, sumado por objeto (o por texto) y grupo. */
function totalRows(steps: Step[], prerequisiteNeeds: PrerequisiteNeed[], known: Set<string>) {
  const rows = new Map<
    string,
    { category: NeedCategory | null; row: TotalRowView; parts: number[][] }
  >()
  // Los prerrequisitos van como el paso 0, como en silvestre-checklist.
  const lists: (Need | PrerequisiteNeed)[][] = [
    prerequisiteNeeds,
    ...steps.map((step) => step.needs ?? []),
  ]
  lists.forEach((needs, n) => {
    for (const need of needs) {
      if (need.countsInTotal === false) continue
      const row = needRow(need)
      if (!row) continue
      // Una fila por objeto (o por texto), con la clave de lo conseguido: la misma que su
      // casilla, aunque cambie de grupo o de mayúsculas entre pasos. Va en el grupo del primero.
      const key = row.key
      const seen = rows.get(key)
      const quantities = [
        (need as CountedNeed).countedQuantity ?? row.quantity,
        ...(row.alternatives ?? []).map((option) => option.quantity),
      ]
      if (seen) {
        seen.parts.push(quantities)
        if (row.reusable) seen.row.reusable = true
        if (!seen.row.steps.includes(n)) seen.row.steps.push(n)
        const pre = prerequisiteOf(need, known)
        if (pre && !seen.row.prerequisites?.includes(pre)) {
          seen.row.prerequisites = [...(seen.row.prerequisites ?? []), pre]
        }
      } else {
        const { note: _note, ...rest } = row
        const pre = prerequisiteOf(need, known)
        const prerequisite = pre ? { prerequisites: [pre] } : {}
        rows.set(key, {
          category: need.category ?? null,
          row: { ...rest, steps: [n], ...prerequisite },
          parts: [quantities],
        })
      }
    }
  })
  // Lo que se conserva tras usarlo (si lo dice cualquiera de sus filas) cuenta la mayor
  // cantidad de cada opción; lo demás, la suma. No depende del orden de los pasos.
  return [...rows.values()].map(({ category, row, parts }) => {
    const total = (at: number) => {
      const amounts = parts.map((part) => part[at] ?? 0)
      return row.reusable ? Math.max(...amounts) : amounts.reduce((sum, n) => sum + n, 0)
    }
    return {
      category,
      row: {
        ...row,
        quantity: total(0),
        ...(row.alternatives && {
          alternatives: row.alternatives.map((alt, at) => ({ ...alt, quantity: total(at + 1) })),
        }),
      },
    }
  })
}

/** Lo que recibe la isla de la checklist; el índice /checklists saca de ello su porcentaje. */
export function islandData(data: ChecklistData): ChecklistIslandData {
  const { checklist, questGraph, torreLevels } = data
  const steps = checklist.steps ?? []
  const closedIds = new Set(steps.flatMap(closedSteps))
  const islandSteps = steps.map((step): ChecklistIslandData['steps'][number] => {
    const open = openStops(step.segments ?? [], closedIds.has(step.stepId ?? ''))
    return [
      step.stepId ?? '',
      step.legacyNumber ?? null,
      (step.quests ?? []).flatMap((row): IslandQuest[] => {
        const quest = populated(row.quest)
        const key = questRowKey(row)
        if (!quest || key === null) return []
        const stop = open.get(quest.id)
        if (!stop) return [[key, row.kind]]
        return [stop.later ? [key, row.kind, stop.at, 1] : [key, row.kind, stop.at]]
      }),
    ]
  })
  // Las misiones opcionales que termina otro paso, por el paso que las termina.
  const optionalDoneBy = new Map<string, number[]>()
  for (const step of steps) {
    for (const row of step.quests ?? []) {
      const quest = populated(row.quest)
      if (!quest || row.kind !== 'optional' || !row.optionalDoneBy) continue
      optionalDoneBy.set(row.optionalDoneBy, [
        ...(optionalDoneBy.get(row.optionalDoneBy) ?? []),
        questRowKey(row) ?? quest.dofusId,
      ])
    }
  }

  // Lo que el progreso necesita de cada misión, por su ID de DofusDB.
  const byDofusId = new Map<number, QuestNode & { level: number }>()
  const rowNames = new Map<number, string>()
  const anyOf = new Map<number, number[]>()
  for (const step of steps) {
    for (const row of step.quests ?? []) {
      const quest = populated(row.quest)
      const key = questRowKey(row)
      if (!quest || key === null || byDofusId.has(key)) continue
      rowNames.set(key, row.label || quest.name)
      const node = questGraph[quest.id]
      if (key < 0) {
        // Una fila genérica pesa como la más fácil de sus misiones, con los objetivos de la
        // primera; no pide ni es madre de nada.
        const others = (row.alternatives ?? []).flatMap((alt) => {
          const found = populated(alt as Relation<Quest>)
          return found ? [found] : []
        })
        anyOf.set(key, [quest.dofusId, ...others.map((other) => other.dofusId)])
        // Las suyas pueden no tener fila propia; si la tienen, manda el nombre de su fila.
        for (const { dofusId, name } of [quest, ...others]) {
          if (!rowNames.has(dofusId)) rowNames.set(dofusId, name)
        }
        const levels = [quest, ...others].flatMap((q) => (q.levelMin == null ? [] : [q.levelMin]))
        const levelMin = levels.length ? Math.min(...levels) : null
        byDofusId.set(key, {
          dofusId: key,
          levelMin,
          startCriterion: null,
          objectives: node?.objectives ?? [],
          prerequisites: [],
          level: questLevel(undefined, levelMin),
        })
        continue
      }
      const levelMin = node?.levelMin ?? quest.levelMin ?? null
      byDofusId.set(key, {
        dofusId: key,
        levelMin,
        startCriterion: node?.startCriterion ?? null,
        objectives: node?.objectives ?? [],
        prerequisites: node?.prerequisites ?? [],
        level: questLevel(torreLevels[quest.id], levelMin),
      })
    }
  }
  const weightedSteps = islandSteps.map(([, , quests]) => ({
    quests: quests.map(([id, kind]) => [id, kind] as const),
  }))
  const points = Object.fromEntries(
    [...byDofusId].map(([id, node]) => [id, questPoints(node.level, node.objectives.length)]),
  )
  // Lo que piden las misiones de la ruta se sigue también a través de las de fuera.
  const direct = Object.fromEntries(
    Object.values(questGraph).map((node) => [node.dofusId, node.prerequisites]),
  )
  const prereqs = routePrerequisites([...byDofusId.keys()], direct)
  const completedBy = (checklist.completedBy ?? []).flatMap((row): [number, number[]][] => {
    const quest = populated(row.quest)
    const by = (row.by ?? []).flatMap((id) => {
      const found = populated(id as Relation<Quest>)
      return found ? [found.dofusId] : []
    })
    // Sin todas las que la terminan, terminarla sola sería adelantarse: la fila no va.
    return quest && by.length && by.length === (row.by ?? []).length ? [[quest.dofusId, by]] : []
  })
  // Las que piden a otra terminada, las que terminan sola a otra, las que valen por una fila
  // genérica y las que van en varios pasos.
  const seen = new Set<number>()
  const named = new Set([
    ...Object.entries(prereqs).flatMap(([id, needs]) => (needs.length ? [Number(id)] : [])),
    ...completedBy.flatMap(([, by]) => by),
    ...[...anyOf.values()].flat(),
    ...islandSteps.flatMap(([, , quests]) =>
      [...new Set(quests.map(([id]) => id))].filter((id) => seen.has(id) || !seen.add(id)),
    ),
  ])

  return {
    checklistId: checklist.id,
    slug: checklist.slug,
    version: checklist.updatedAt,
    names: Object.fromEntries([...rowNames].filter(([id]) => named.has(id))),
    items: itemSteps(
      steps,
      checklist.prerequisites?.needs ?? [],
      new Set(prerequisiteKeys(checklist)),
    ),
    steps: islandSteps,
    closes: steps.flatMap((step): [string, string[]][] => {
      const resolves = (step.segments ?? []).some((segment) => segment.kind === 'resolve')
      const closes = closedSteps(step)
      return resolves || closes.length ? [[step.stepId ?? '', closes]] : []
    }),
    optionalDoneBy: [...optionalDoneBy],
    prerequisites: prerequisiteKeys(checklist),
    compositeKeys: [
      ...new Set(
        [
          ...steps.flatMap((step) => step.needs ?? []),
          ...(checklist.prerequisites?.needs ?? []),
        ].flatMap((need) => {
          const row = needRow(need)
          return row && /[|@]/.test(row.key) ? [row.key] : []
        }),
      ),
    ],
    anyOf: [...anyOf],
    completedBy,
    legacy: checklist.legacy,
    weights: stepWeights(weightedSteps, points).map(({ w, shares }) => [w, shares]),
    objectives: Object.fromEntries(
      [...byDofusId].map(([id, node]) => [id, node.objectives.length]),
    ),
    prereqs,
    parents: questParents(weightedSteps, Object.fromEntries(byDofusId)),
    checklists: Object.fromEntries(
      data.checklists.flatMap(({ id, name, legacyId }) => [
        [String(id), name],
        ...(legacyId ? [[legacyId, name]] : []),
      ]),
    ),
    legacyIds: Object.fromEntries(
      data.checklists.flatMap(({ id, legacyId }) => (legacyId ? [[legacyId, id]] : [])),
    ),
  }
}

export type ChecklistRoute = LegacyRoute

/**
 * Qué hace /<slug> con una checklist: la Publicada tiene página; la En preparación no
 * (como una guía de Dofus En preparación) y lleva a la de Squarespace, salvo que ese enlace
 * sea esta misma web, que daría vueltas sin fin. La vista previa del panel siempre la pinta.
 * La misma regla que las páginas sueltas (src/lib/site/legacy.ts).
 */
export function checklistRoute(
  checklist: Pick<Checklist, 'state' | 'legacyHref'>,
  preview: boolean,
  siteUrl: string,
): ChecklistRoute {
  return legacyRoute(checklist, preview, siteUrl)
}

type Trail = Pick<ChecklistView, 'slug' | 'title' | 'breadcrumb'>

/** Las migas de una parte con su propia página: las de la checklist y, detrás, la checklist. */
const partBreadcrumb = (view: Trail, part: { name: string; href: string }, siteUrl: string) =>
  buildBreadcrumb(
    [...view.breadcrumb.parents, { name: view.title, href: `/${view.slug}` }],
    part,
    siteUrl,
  )

export const stepBreadcrumb = (
  view: Trail,
  step: Pick<StepView, 'n' | 'label'>,
  siteUrl: string,
): BreadcrumbData =>
  partBreadcrumb(
    view,
    { name: `${s.stepPrefix(step.n)}${step.label}`, href: stepPagePath(view.slug, step.n) },
    siteUrl,
  )

export const totalsBreadcrumb = (view: Trail, siteUrl: string): BreadcrumbData =>
  partBreadcrumb(view, { name: s.tabs.items, href: totalsPagePath(view.slug) }, siteUrl)
