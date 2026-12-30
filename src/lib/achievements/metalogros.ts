// El índice de metalogros (DESIGN.md, Metalogros index): las zonas de Torre en tres grupos,
// sus logros y guías, lo que está En preparación y los datos de la búsqueda. Código puro: la
// página carga los documentos y esto decide qué se pinta.

import type { ImageAsset } from '@/components/ui/types'
import { corrected, hiddenByTorre, type Correction } from '@/lib/game-data/correction'
import type { RouteQuest } from '@/lib/guides/route'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { slugAliases } from '@/lib/redirects/lost-letters'
import type { Media } from '@/payload-types'

import { achievementRowsAttr, type AchievementRows } from './completion'
import { distinctRows, questMarkAttr } from '@/lib/checklists/progress/quest-mark'
import type { City } from '@/lib/guides/city-lists'

import { cityQuestIds } from './cities'
import { classQuests, type ClassQuest } from './class-quests'
import { mapStops } from './map-stops'
import type { IndexSearchData } from './metalogros-search'
import {
  asksAll,
  type GameQuestRow,
  type PageCities,
  pathNames,
  rowQuestIds,
  splitPaths,
} from './page'
import { achievementStrings, metalogrosStrings, type GroupSection, type PageState } from './strings'
import { zoneOfQuest } from './zone-areas'

type MediaRef = number | Media | (Partial<Media> & { id: number }) | null | undefined
type Relation<T> = number | T | null | undefined
/** Lo que Torre corrigió de un dato del juego (src/lib/game-data/correction.ts). */
type Corrected = { correction?: Correction | null }

export interface IndexGroupDoc {
  id: number
  name: string
  slug: string
  section?: GroupSection | null
  order?: number | null
  state: PageState
  representative?:
    | {
        relationTo: 'npcs'
        value: Relation<{ name?: string | null; renderRight?: MediaRef } & Corrected>
      }
    | {
        relationTo: 'monsters'
        value: Relation<{ name?: string | null; image?: MediaRef } & Corrected>
      }
    | null
  guides?: Relation<{ id: number }>[] | null
}

/** Lo que usa el índice de una misión. */
type IndexQuest = {
  /** La clave de la misión en el progreso: la de DofusDB, no la de Payload. */
  dofusId?: number | null
  name?: string | null
  levelMin?: number | null
  startCriterion?: string | null
} & Pick<RouteQuest, 'startPositions' | 'stages'> &
  Corrected

export interface IndexPageDoc {
  id: number
  name: string
  slug: string
  state: PageState
  group?: Relation<{ id: number }>
  achievement?: Relation<
    {
      icon?: MediaRef
      /** Los objetivos que son misiones y todos, también esas (onlyAsksQuests). */
      quests?: GameQuestRow[] | null
      objectives?: { name?: string | null }[] | null
    } & Corrected
  >
  /** Las vías del logro, en orden (splitPaths). */
  paths?: { name?: string | null }[] | null
  quests?:
    | {
        name?: string | null
        quests?: Relation<IndexQuest>[] | null
      }[]
    | null
  /** Las de cada ciudad, en un logro de alineamiento (withCityQuests). */
  cities?: PageCities<IndexQuest> | null
}

/** Una guía publicada y su misión del juego. */
export interface IndexGuideDoc {
  title: string
  slug: string
  quest?: Relation<
    Pick<IndexQuest, 'dofusId' | 'levelMin'> & {
      repeats?: 'daily' | 'weekly' | null
      categoryId?: number | null
      startPositions?: { subAreaId?: number | null }[] | null
    } & Corrected
  > | null
}

/** Una de «Otras guías». */
export interface IndexGuide {
  name: string
  href: string
  /** «Nivel 100 · Diaria». */
  meta?: string
  level?: number
}

export interface IndexData {
  groups: IndexGroupDoc[]
  /** Las páginas de logro, en el orden de su metalogro. */
  pages: IndexPageDoc[]
  /** Las guías publicadas, por su ID: las de «Otras guías» y las que busca el índice. */
  guides: Map<number, IndexGuideDoc>
  /** El área del juego de cada subzona, para saber de qué zona es una guía. */
  areas?: ReadonlyMap<number, number>
  /** Las subzonas (su ID del juego) que no están en el Mundo de los Doce (mapStops). */
  elsewhere?: ReadonlySet<number>
}

/** Las misiones de un logro de alineamiento en una ciudad. */
export interface IndexCity {
  city: City
  /** «Misiones 1 a 10»; el de una orden, su nivel. */
  meta: string
  /** `mark`: su marca en el progreso (questMarkAttr). */
  quests: { number?: number; title: string; order?: string; href?: string; mark?: string }[]
}

/** Con sus misiones, para saber en el navegador si un personaje lo completó. */
export interface IndexAchievement extends AchievementRows {
  name: string
  href?: string
  meta: string
  off: boolean
  icon?: ImageAsset
  /** Del nivel en que empieza su primera misión al de la última. */
  levels?: [number, number]
  /** Por dónde pasa en el mapamundi: «6515,4969 6584,4969». */
  stops?: string
  /** Uno de alineamiento: las misiones de Bonta y las de Brakmar. */
  cities?: IndexCity[]
  /** De una orden: basta con una de sus misiones. */
  order?: true
}

export interface IndexZone {
  name: string
  /** El ancla del panel y de su lista: astrub. */
  anchor: string
  /**
   * Las otras formas del ancla que abren el mismo panel: la de Squarespace sin «ñ»
   * (montaa-de-los-koalaks) o la corregida, mientras los datos cambian.
   */
  aliases: string[]
  /** En preparación: la etiqueta callada. */
  preparing: boolean
  /** Sin nada publicado: se ve apagada entera, sin panel. */
  off: boolean
  art?: ImageAsset
  /** El icono del primer logro, si no hay representante con imagen. */
  icon?: ImageAsset
  /** El recuento de la ficha: «7 logros», o «230 misiones» si no tiene logros. */
  count: string
  /** El de su cabecera: «7 logros · 50 misiones». */
  counts: string
  /** Del nivel en que empieza su primer logro al del último. */
  levels?: [number, number]
  /** «En preparación: 5 de sus 12 logros». */
  prep?: string
  achievements: IndexAchievement[]
  /** Se elige ciudad: sus logros son de alineamiento. */
  cities?: true
  /** La misión de cada clase, si uno de sus logros la pide. */
  classes?: ClassQuest[]
  /** Por nivel, las que puso Torre y las que empiezan aquí y no están en ningún logro. */
  guides: IndexGuide[]
}

export interface IndexView {
  sections: { key: GroupSection; title: string; zones: IndexZone[] }[]
  search: IndexSearchData
}

const s = metalogrosStrings
const NOWHERE: ReadonlySet<number> = new Set()
const relationId = (value: Relation<{ id: number }>) =>
  value == null ? null : typeof value === 'number' ? value : value.id
const populated = <T extends object>(value: Relation<T>): T | null =>
  value && typeof value === 'object' ? value : null
/** Un dato del juego con lo que Torre corrigió encima, o null si lo ocultó. */
const shown = <T extends object>(value: Relation<T>): T | null => {
  const doc = populated(value)
  return doc && !hiddenByTorre(doc) ? (corrected(doc as never) as T) : null
}
const asset = (value: MediaRef) => mediaImageAsset(populated(value) as Media | null) ?? undefined
const collator = new Intl.Collator('es', { sensitivity: 'base' })
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

/** Las misiones de todas sus ciudades; en un logro que no es de alineamiento, ninguna. */
const cityRows = (page: IndexPageDoc) => page.cities?.paths.flatMap(({ rows }) => rows) ?? []

function levels(page: IndexPageDoc): [number, number] | null {
  const rows = [...(page.quests ?? []), ...cityRows(page).map(({ quest }) => ({ quests: [quest] }))]
  const known = rows.flatMap((row) => {
    const found = (row.quests ?? []).flatMap((quest) => shown(quest)?.levelMin ?? [])
    return found.length ? [Math.min(...found)] : []
  })
  if (!known.length) return null
  return [Math.min(...known), Math.max(...known)]
}

/** Del menor al mayor de todos, o nada si no se sabe ninguno. */
function span(ranges: readonly ([number, number] | undefined)[]): [number, number] | undefined {
  const known = ranges.flatMap((range) => (range ? [range] : []))
  if (!known.length) return undefined
  return [Math.min(...known.map(([min]) => min)), Math.max(...known.map(([, max]) => max))]
}

/**
 * Si se sabe que el logro del juego pide solo misiones. La importación pone cada misión también
 * en `objectives` (mapAchievement), así que con el dato completo hay tantos objetivos como
 * misiones. Con más, pide otra cosa; con menos o sin ninguno, falta el dato y no se sabe.
 */
function onlyAsksQuests(page: IndexPageDoc): boolean {
  const game = populated(page.achievement)
  const objectives = game?.objectives?.length ?? 0
  return objectives > 0 && objectives === (game?.quests?.length ?? 0)
}

/**
 * Las misiones de un logro, para que el navegador sepa si un personaje lo completó: sus filas,
 * repartidas en sus vías como en su página y, si el juego pide todas las de una, así. `more` si no basta con ellas, porque el logro pide
 * más o no se sabe todo lo que pide, o porque una fila no trae ninguna que el progreso sepa
 * marcar.
 */
function questRows(page: IndexPageDoc): AchievementRows {
  if (page.cities) return cityWays(page.cities)
  const rows = (page.quests ?? []).map((row) => ({
    name: '',
    quests: rowQuestIds((row.quests ?? []).map(shown)),
  }))
  const known = rows.filter((row) => row.quests.length > 0)
  const { common, paths } = splitPaths(known, pathNames(page))
  const game = populated(page.achievement)?.quests
  const marks = (list: readonly { quests: number[] }[]) =>
    list.map(({ quests }) => (asksAll(quests, game) ? { all: quests } : quests))
  const attr = achievementRowsAttr(
    marks(common),
    paths.map((path) => marks(path.rows)),
  )
  if (!attr) return {}
  const enough = onlyAsksQuests(page) && known.length === rows.length
  return { rows: attr, ...(!enough && { more: true }) }
}

/** Las misiones de DofusDB de cada fila de una ciudad (cityQuestIds). */
const cityMarks = (rows: PageCities<IndexQuest>['paths'][number]['rows']) =>
  cityQuestIds(rows.map(({ number, quest }) => ({ number, ids: rowQuestIds([shown(quest)]) })))

/**
 * Un logro de alineamiento se completa con las de una ciudad: el juego pide «Alineamiento 10» y la décima
 * misión pide las nueve de antes. El de una orden, con una. Una ciudad con alguna sin misión conocida no
 * cuenta: no se sabría que está.
 */
function cityWays({ choice, paths }: PageCities<IndexQuest>): AchievementRows {
  const ways = choice
    ? paths.flatMap(({ rows }) => cityMarks(rows).map((ids) => [ids]))
    : paths.map(({ rows }) => distinctRows(cityMarks(rows)))
  const known = ways.filter((way) => way.length > 0 && way.every((ids) => ids.length > 0))
  return known.length > 0 ? { rows: achievementRowsAttr([], known) } : {}
}

/** Lo que se ve de un logro de alineamiento en cada ciudad. */
function citiesOf({ choice, paths }: PageCities<IndexQuest>): IndexCity[] {
  return paths.map(({ city, rows }) => {
    const marks = cityMarks(rows)
    const numbers = rows.flatMap(({ number }) => number ?? [])
    const range = span(
      rows.map(({ quest }): [number, number] | undefined => {
        const level = shown(quest)?.levelMin
        return level == null ? undefined : [level, level]
      }),
    )
    const meta =
      !choice && numbers.length > 0
        ? s.cityNumbers(Math.min(...numbers), Math.max(...numbers))
        : range
          ? s.levels(range)
          : ''
    return {
      city,
      meta,
      quests: rows.map(({ number, title, order, guide }, at) => {
        const mark = questMarkAttr(marks[at])
        return {
          ...(number && { number }),
          title,
          ...(order && { order }),
          ...(guide && { href: `/${guide}` }),
          ...(mark && { mark }),
        }
      }),
    }
  })
}

function art(group: IndexGroupDoc): ImageAsset | undefined {
  const chosen = group.representative
  if (!chosen) return undefined
  if (chosen.relationTo === 'npcs') return asset(shown(chosen.value)?.renderRight)
  return asset(shown(chosen.value)?.image)
}

const guideRow = ({ title, slug, quest }: IndexGuideDoc): IndexGuide => {
  const { levelMin: level, repeats } = shown(quest) ?? {}
  const meta = [level && s.levels([level, level]), repeats && s.repeats[repeats]]
    .filter(Boolean)
    .join(' · ')
  return {
    name: title,
    href: `/${slug}`,
    ...(meta && { meta }),
    ...(level && { level }),
  }
}

/**
 * Las guías que no están en ningún logro ni puso Torre en una zona, por la zona donde empieza su misión
 * (zoneOfQuest). La que el juego no sitúa solo sale en el buscador.
 */
function looseGuides({ groups, pages, guides, areas }: IndexData): Map<string, IndexGuideDoc[]> {
  const placed = new Set(groups.flatMap((group) => (group.guides ?? []).map(relationId)))
  const inCity = new Set(pages.flatMap((page) => cityRows(page).map(({ guide }) => guide)))
  const asked = new Set(
    pages.flatMap((page) =>
      (page.quests ?? []).flatMap((row) =>
        (row.quests ?? []).map((quest) => shown(quest)?.dofusId),
      ),
    ),
  )
  const found = new Map<string, IndexGuideDoc[]>()
  for (const [id, guide] of guides) {
    const quest = shown(guide.quest)
    if (!quest || placed.has(id) || inCity.has(guide.slug) || asked.has(quest.dofusId)) continue
    const subArea = quest.startPositions?.[0]?.subAreaId
    const zone = zoneOfQuest({
      category: quest.categoryId,
      subArea,
      area: areas?.get(subArea ?? -1),
    })
    if (zone) found.set(zone, [...(found.get(zone) ?? []), guide])
  }
  for (const list of found.values()) list.sort((a, b) => collator.compare(a.title, b.title))
  return found
}

/** Lo que pinta el índice de metalogros y lo que busca su buscador. */
export function metalogrosIndexView(data: IndexData): IndexView {
  const byGroup = new Map<number, IndexPageDoc[]>()
  for (const page of data.pages) {
    const id = relationId(page.group)
    if (id !== null) byGroup.set(id, [...(byGroup.get(id) ?? []), page])
  }

  const loose = looseGuides(data)
  const guideOf = new Map(
    [...data.guides.values()].flatMap(({ slug, quest }): [number, string][] => {
      const id = shown(quest)?.dofusId
      return id == null ? [] : [[id, `/${slug}`]]
    }),
  )
  const zones = new Map<number, IndexZone>()
  for (const group of data.groups) {
    const pages = byGroup.get(group.id) ?? []
    const achievements = pages.map((page): IndexAchievement => {
      const off = page.state !== 'published'
      const quests = (page.quests ?? []).length
      const range = levels(page)
      const meta = [quests ? s.quests(quests) : '', range ? s.levels(range) : '']
        .filter(Boolean)
        .join(' · ')
      const stops = off
        ? []
        : mapStops(
            (page.quests ?? []).flatMap((row) => (row.quests ?? []).map(shown)),
            data.elsewhere ?? NOWHERE,
          )
      const icon = asset(shown(page.achievement)?.icon)
      return {
        name: page.name,
        ...(!off && { href: `/${page.slug}` }),
        meta,
        off,
        ...(icon && { icon }),
        ...(!off && questRows(page)),
        ...(range && { levels: range }),
        ...(stops.length > 0 && { stops: stops.join(' ') }),
        ...(!off && page.cities && { cities: citiesOf(page.cities) }),
        ...(!off && page.cities?.choice && { order: true }),
      }
    })
    // Las de Bonta y Brakmar ya están en su logro.
    const inCity = new Set(
      pages.flatMap((page) => cityRows(page).flatMap(({ guide }) => guide ?? [])),
    )
    const anchor = group.slug.replace(/^metalogro-/, '')
    const guides = [
      ...(group.guides ?? []).flatMap((guide) => data.guides.get(relationId(guide) ?? -1) ?? []),
      ...(loose.get(anchor) ?? []),
    ]
      .filter(({ slug }) => !inCity.has(slug))
      .map(guideRow)
      // Sin nivel, primero: explican cómo llegar. Con el mismo, como las puso Torre.
      .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    const questCount =
      pages.reduce((total, page) => total + (page.quests ?? []).length, 0) +
      inCity.size +
      guides.length
    const preparing = group.state !== 'published'
    const ready = achievements.filter((a) => !a.off).length
    const off = preparing && ready === 0 && guides.length === 0
    const counts = [
      achievements.length ? s.achievements(achievements.length) : '',
      questCount ? s.quests(questCount) : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const firstIcon = achievements.find((a) => a.icon)?.icon
    const zoneArt = art(group)
    const zoneLevels = span(achievements.map((a) => a.levels))
    const classes = classQuests(
      pages
        .filter(({ state }) => state === 'published')
        .flatMap(({ quests }) => quests ?? [])
        .map((row) => (row.quests ?? []).flatMap((quest) => shown(quest) ?? [])),
      guideOf,
    )
    zones.set(group.id, {
      name: group.name,
      anchor,
      aliases: slugAliases(anchor, group.name),
      preparing,
      off,
      ...(zoneArt ? { art: zoneArt } : firstIcon ? { icon: firstIcon } : {}),
      count: achievements.length
        ? s.achievements(achievements.length)
        : questCount
          ? s.quests(questCount)
          : '',
      counts,
      ...(zoneLevels && { levels: zoneLevels }),
      ...(preparing && {
        prep:
          ready && ready < achievements.length
            ? s.prepPartial(achievements.length - ready, achievements.length)
            : s.preparing,
      }),
      achievements,
      ...(achievements.some(({ cities }) => cities) && { cities: true }),
      ...(classes.length > 0 && { classes }),
      guides,
    })
  }

  const inSection = (key: GroupSection) =>
    data.groups.filter((group) => (group.section ?? 'zones') === key)
  const byOrder = (a: IndexGroupDoc, b: IndexGroupDoc) =>
    (a.order ?? Infinity) - (b.order ?? Infinity) || collator.compare(a.name, b.name)
  const byName = (a: IndexGroupDoc, b: IndexGroupDoc) => collator.compare(a.name, b.name)
  const sections = (['zones', 'stories', 'seasonal'] as const).map((key) => ({
    key,
    title: achievementStrings.sections[key],
    zones: inSection(key)
      .sort(key === 'stories' ? byOrder : byName)
      .map((group) => zones.get(group.id)!),
  }))

  const search: IndexSearchData = { z: [], a: [], q: [], g: [] }
  const ordered = sections.flatMap((section) => section.zones)
  for (const zone of ordered) {
    search.z.push(
      zone.off ? [zone.name, zone.anchor, zone.counts, 1] : [zone.name, zone.anchor, zone.counts],
    )
  }
  // Los nombres que ya llevan a un logro que se abre, sin tildes ni mayúsculas.
  const selectable = new Set<string>()
  for (const group of data.groups) {
    const zone = zones.get(group.id)!
    for (const page of byGroup.get(group.id) ?? []) {
      const off = zone.off || page.state !== 'published'
      const rows = page.quests ?? []
      const href = `/${page.slug}`
      const [city] = page.cities?.paths ?? []
      const count = page.cities?.choice ? 1 : (city?.rows.length ?? rows.length)
      const index =
        search.a.push(
          off ? [page.name, zone.name, href, count, 1] : [page.name, zone.name, href, count],
        ) - 1
      cityRows(page).forEach(({ title, number }) => {
        search.q.push([title, number ?? 1, index])
        if (!off) selectable.add(fold(title))
      })
      rows.forEach((row, position) => {
        // El nombre que Torre dio a la fila y el de cada misión de la fila, con su corrección:
        // «Recolección en…» se encuentra, y también cada misión que agrupa.
        const quests = (row.quests ?? []).flatMap((quest) => shown(quest)?.name?.trim() || [])
        const names = new Set([row.name?.trim(), ...quests].filter((name) => !!name))
        for (const name of names) {
          search.q.push([name!, position + 1, index])
          if (!off) selectable.add(fold(name!))
        }
      })
    }
  }

  // Las guías publicadas que no se encuentran ya por la fila de un logro publicado: las de
  // «Otras guías», con su zona, y luego las sueltas, por orden alfabético.
  const zoneGuides = ordered.flatMap((zone) =>
    zone.guides.map((guide) => [guide.name, guide.href, zone.name] as [string, string, string]),
  )
  const others = [...data.guides]
    .map(([, guide]) => [guide.title, `/${guide.slug}`, ''] as [string, string, string])
    .sort((a, b) => collator.compare(a[0], b[0]))
  const seen = new Set<string>()
  for (const row of [...zoneGuides, ...others]) {
    if (selectable.has(fold(row[0])) || seen.has(row[1])) continue
    seen.add(row[1])
    search.g!.push(row)
  }

  return { sections, search }
}
