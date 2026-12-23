// Los sitios y los destinos del tablero (C1). Un anuncio cuelga de un destino (`Target`: una
// mazmorra, una misión o un paso) y sale en todos los sitios que lo piden: el paso de una
// checklist o la guía de una misión. Nada se copia en el anuncio, así que editar una checklist no
// lo rompe. Código puro: lo que lee Payload está en places-cache.ts.
import type { ImageAsset } from '@/components/ui/types'
import { dungeonPicks } from '@/lib/achievements/page'
import { questRowKey, stepLabel } from '@/lib/checklists/page'
import { populated, relationId, shown, type Relation } from '@/lib/checklists/relations'
import { dungeonChooser } from '@/lib/guides/dungeons'
import { needKey } from '@/lib/guides/need-notes'
import { guideDungeonNotes } from '@/lib/guides/page'
import { isSlugFormat } from '@/lib/guides/slug'
import { fold } from '@/lib/text/fold'
import type { Checklist, Quest, QuestGuide } from '@/payload-types'

import { parseTarget, type Target, type TargetKind } from './rules'

/** Lo leído de Payload, como lo ve un visitante y con lo que Torre corrigió. */
export interface PlacesSource {
  /** Las checklists publicadas de pasos, con sus misiones y sus jefes poblados. */
  checklists: Pick<Checklist, 'slug' | 'name' | 'steps'>[]
  guides: Pick<QuestGuide, 'slug' | 'title' | 'quest' | 'summary'>[]
  dungeons: {
    id: number
    dofusId: number
    name: string
    level: number | null
    bosses: { id: number; name: string; image?: ImageAsset }[]
  }[]
}

type TargetData = { name: string; boss?: string; level: number | null; image?: ImageAsset }

/** Todo lo publicado, en objetos planos: se guarda como JSON en la caché de datos. */
export interface BoardPlaces {
  /** Por su clave (`targetKey`). */
  targets: Record<string, TargetData>
  /** Por el slug: el nombre de la checklist y sus pasos, en orden. */
  checklists: Record<string, { name: string; steps: string[] }>
  /** Por el stepId. */
  steps: Record<string, { checklist: string; n: number; name: string; targets: string[] }>
  /** Por el slug. */
  guides: Record<string, { name: string; targets: string[] }>
}

/** Un sitio donde sale el tablero: un paso (su stepId) o la guía de una misión (su slug). */
export type Place = { kind: 'step' | 'guide'; ref: string }

/** Un sitio que pide un destino, con lo que hace falta para enlazarlo. */
export type PlaceLink =
  | { kind: 'step'; checklist: string; step: number; name: string; href: string }
  | { kind: 'guide'; name: string; href: string }

export type TargetInfo = TargetData & { places: PlaceLink[] }

/** Un sitio, con los destinos para los que se puede buscar gente en él. */
export type PlaceView = PlaceLink & { targets: (Target & TargetInfo)[] }

/** Un destino que piden decenas de guías enseña unas pocas. */
const MAX_PLACES = 6

export const targetKey = (kind: string, ref: string | number) => `${kind}:${ref}`
/** Lo contrario de `targetKey`. */
export const asTargets = (keys: Iterable<string>): Target[] =>
  [...keys].map((key) => {
    const at = key.indexOf(':')
    return { kind: key.slice(0, at) as TargetKind, ref: key.slice(at + 1) }
  })

/** El slug y el stepId llegan de la petición: solo valen las claves propias del objeto. */
const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(record, key) ? record[key] : undefined

/** `step:<stepId>` o `guide:<slug>`, como va en la dirección; lo demás, `null`. */
export function parsePlace(value: string | null): Place | null {
  const [, kind, ref] = /^(step|guide):(.+)$/.exec(value ?? '') ?? []
  if (!kind || !ref) return null
  if (kind === 'guide') return isSlugFormat(ref) ? { kind, ref } : null
  return parseTarget('step', ref) && { kind: 'step', ref }
}

export function buildPlaces({ checklists, guides, dungeons }: PlacesSource): BoardPlaces {
  const places: BoardPlaces = { targets: {}, checklists: {}, steps: {}, guides: {} }

  const add = (kind: TargetKind, ref: string | number, data: TargetData): string => {
    const key = targetKey(kind, ref)
    places.targets[key] ??= data
    return key
  }
  const addDungeon = ({ dofusId, name, level, bosses }: PlacesSource['dungeons'][number]) => {
    const image = bosses.find((boss) => boss.image)?.image
    return add('dungeon', dofusId, {
      name,
      ...(bosses[0] && { boss: bosses[0].name }),
      level,
      ...(image && { image }),
    })
  }
  const addQuest = (quest: Quest) =>
    add('quest', quest.dofusId, { name: quest.name, level: quest.levelMin ?? null })

  const byBoss = new Map<number, PlacesSource['dungeons']>()
  for (const dungeon of dungeons) {
    for (const boss of dungeon.bosses) {
      byBoss.set(boss.id, [...(byBoss.get(boss.id) ?? []), dungeon])
    }
  }

  for (const { slug, name, steps } of checklists) {
    const ids: string[] = []
    for (const [index, step] of (steps ?? []).entries()) {
      const { stepId } = step
      // Uno con otra forma no podría llevar un anuncio (parseTarget).
      if (!stepId || !parseTarget('step', stepId)) continue
      ids.push(stepId)
      // Una fila genérica («cualquiera de estas») no es una misión: para esa está el paso.
      const quests = (step.quests ?? []).flatMap((row) => {
        const quest = shown(row.quest as Relation<Quest>)
        return quest && (questRowKey(row) ?? 0) > 0 ? [quest] : []
      })
      const levels = quests.flatMap((quest) => quest.levelMin ?? [])
      const label = stepLabel((step.segments ?? []).map((segment) => segment.text).join(' '))
      const targets = [
        ...(step.bosses ?? []).flatMap((boss) =>
          (byBoss.get(relationId(boss) ?? 0) ?? []).map(addDungeon),
        ),
        ...quests.map(addQuest),
        add('step', stepId, { name: label, level: levels.length ? Math.max(...levels) : null }),
      ]
      places.steps[stepId] = {
        checklist: slug,
        n: index + 1,
        name: label,
        targets: [...new Set(targets)],
      }
    }
    places.checklists[slug] = { name, steps: ids }
  }

  const named = dungeons.map((dungeon) => ({
    ...dungeon,
    source: dungeon,
    bosses: dungeon.bosses.map((boss) => boss.name),
  }))
  for (const guide of guides) {
    // Como en su página: la mazmorra que Torre eligió en esta guía y, si no, la que casa sola.
    const picks = dungeonPicks([{ needs: (guide.summary?.needs ?? null) as never }])
    const choose = dungeonChooser(named, (label) => picks.get(needKey(label)))
    const quest = shown(populated(guide.quest as Relation<Quest>))
    const targets = [
      ...guideDungeonNotes(guide as Parameters<typeof guideDungeonNotes>[0]).flatMap((label) => {
        const { dungeon } = choose(label)
        return dungeon ? [addDungeon(dungeon.source)] : []
      }),
      ...(quest ? [addQuest(quest)] : []),
    ]
    places.guides[guide.slug] = { name: guide.title, targets: [...new Set(targets)] }
  }
  return places
}

/** Las claves de los destinos de un sitio, o `null` si no existe o no está publicado. */
export function placeTargets(places: BoardPlaces, { kind, ref }: Place): string[] | null {
  return own(kind === 'step' ? places.steps : places.guides, ref)?.targets ?? null
}

/** Los destinos de cada paso de una checklist, por su stepId, o los de una guía, por su slug. */
export function placesOf(
  places: BoardPlaces,
  page: { checklist: string } | { guide: string },
): Record<string, string[]> | null {
  if ('guide' in page) {
    const guide = own(places.guides, page.guide)
    return guide ? { [page.guide]: guide.targets } : null
  }
  const checklist = own(places.checklists, page.checklist)
  if (!checklist) return null
  return Object.fromEntries(checklist.steps.map((id) => [id, places.steps[id]!.targets]))
}

function stepLink(places: BoardPlaces, stepId: string): PlaceLink {
  const { checklist, n, name } = places.steps[stepId]!
  return {
    kind: 'step',
    checklist: places.checklists[checklist]!.name,
    step: n,
    name,
    href: `/${checklist}#paso-${n}`,
  }
}
const guideLink = (places: BoardPlaces, slug: string): PlaceLink => ({
  kind: 'guide',
  name: places.guides[slug]!.name,
  href: `/${slug}`,
})

/** Los sitios que piden cada uno de estos destinos. */
function linksOf(places: BoardPlaces, keys: ReadonlySet<string>): Map<string, PlaceLink[]> {
  const steps = new Map<string, PlaceLink[]>()
  const guides = new Map<string, PlaceLink[]>()
  const note = (into: Map<string, PlaceLink[]>, targets: string[], link: PlaceLink) => {
    for (const key of targets) if (keys.has(key)) into.set(key, [...(into.get(key) ?? []), link])
  }
  for (const [stepId, { targets }] of Object.entries(places.steps)) {
    note(steps, targets, stepLink(places, stepId))
  }
  for (const [slug, { targets }] of Object.entries(places.guides)) {
    note(guides, targets, guideLink(places, slug))
  }
  return new Map(
    [...keys].map((key) => {
      const [first, second] = key.startsWith('quest:') ? [guides, steps] : [steps, guides]
      return [key, [...(first.get(key) ?? []), ...(second.get(key) ?? [])]]
    }),
  )
}

/**
 * Lo que se enseña de cada destino, por su clave. Uno que ya no está (un paso borrado) no sale: el
 * anuncio lo nombra con lo que guardó al publicarse.
 */
export function targetInfo(places: BoardPlaces, keys: Iterable<string>): Map<string, TargetInfo> {
  const wanted = new Set(keys)
  const links = linksOf(places, wanted)
  return new Map(
    [...wanted].flatMap((key) => {
      const data = own(places.targets, key)
      return data ? [[key, { ...data, places: links.get(key)!.slice(0, MAX_PLACES) }] as const] : []
    }),
  )
}

/** Lo que se enseña de un sitio, o `null` si no existe o no está publicado. */
export function placeView(places: BoardPlaces, place: Place): PlaceView | null {
  const keys = placeTargets(places, place)
  if (!keys) return null
  const info = targetInfo(places, keys)
  return {
    ...(place.kind === 'step' ? stepLink : guideLink)(places, place.ref),
    targets: asTargets(info.keys()).map((target) => ({
      ...target,
      ...info.get(targetKey(target.kind, target.ref))!,
    })),
  }
}

type PostTarget = { targetKind: string; targetRef: string; targetName: string }

/** De unos destinos, los que nombran lo que se busca: ellos, su jefe o un sitio que los pide. */
export function matchingTargets<T extends PostTarget>(
  places: BoardPlaces,
  targets: T[],
  search: string,
): T[] {
  const wanted = fold(search.trim())
  const keyOf = (target: PostTarget) => targetKey(target.targetKind, target.targetRef)
  const links = linksOf(places, new Set(targets.map(keyOf)))
  return targets.filter((target) => {
    const data = own(places.targets, keyOf(target))
    const words = [
      data?.name ?? target.targetName,
      data?.boss,
      ...links
        .get(keyOf(target))!
        .flatMap((link) =>
          link.kind === 'step' ? [`${link.checklist}, paso ${link.step}`, link.name] : [link.name],
        ),
    ]
    return words.some((text) => text && fold(text).includes(wanted))
  })
}

/**
 * Para qué se puede publicar, por su nombre: primero lo que empieza así, luego lo que lo lleva
 * dentro, su jefe y, al final, lo que piden los sitios que se llaman así.
 */
export function findTargets(
  places: BoardPlaces,
  search: string,
  limit: number,
): (Target & TargetInfo)[] {
  const wanted = fold(search.trim())
  const all = asTargets(Object.keys(places.targets)).map(({ kind, ref }) => {
    const { name } = places.targets[targetKey(kind, ref)]!
    return { targetKind: kind, targetRef: ref, targetName: name }
  })
  const rank = ({ targetKind, targetRef, targetName }: (typeof all)[number]) => {
    const name = fold(targetName)
    if (name.startsWith(wanted)) return 0
    if (name.includes(wanted)) return 1
    const { boss } = places.targets[targetKey(targetKind, targetRef)]!
    return boss && fold(boss).includes(wanted) ? 2 : 3
  }
  const found = matchingTargets(places, all, search)
    .map((target) => ({ target, rank: rank(target) }))
    .sort((a, b) => a.rank - b.rank || a.target.targetName.localeCompare(b.target.targetName, 'es'))
    .slice(0, limit)
    .map(({ target }) => target)
  const info = targetInfo(
    places,
    found.map(({ targetKind, targetRef }) => targetKey(targetKind, targetRef)),
  )
  return found.map(({ targetKind: kind, targetRef: ref }) => ({
    kind,
    ref,
    ...info.get(targetKey(kind, ref))!,
  }))
}
