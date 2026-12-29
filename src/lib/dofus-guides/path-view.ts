// El camino de la guía de un Dofus (DESIGN.md, Dofus guide page): las partes que Torre ordenó, en
// paradas, y las paradas de la barra. Código puro.

import type { ImageAsset } from '@/components/ui/types'
import { cardLevels } from '@/lib/achievements/page'
import type { RichTextState } from '@/lib/guides/page'

import type { AchievementPartView, DofusQuestCard, PartView } from './page'

/** Una misión del camino: su ancla en la página y el paisaje del lugar donde empieza. */
export type PathQuest = DofusQuestCard & { id: string; scene?: ImageAsset }

/** Una parada: un logro, unas misiones que Torre agrupó o el paso a paso. */
export interface PathStop {
  id: string
  /** Sin nombre, unas misiones sueltas que no son de ningún logro. */
  name?: string
  href?: string
  /** El metalogro, solo en el primero de sus logros. */
  group?: string
  /** «Logro 2 de 5». */
  order?: { number: number; total: number }
  levels?: string
  preparing?: true
  note?: string
  quests: PathQuest[]
  /** Lo que Torre dice antes de la primera misión y lo que dice después. */
  lead: RichTextState[]
  notes: RichTextState[]
  /** La parada del paso a paso (DofusGuideView.body). */
  body?: true
}

/** Lo que se sabe del sitio donde empieza una misión, por su ID de DofusDB. */
export type QuestPlaces = ReadonlyMap<number, { scene?: ImageAsset }>

/**
 * Las partes de una guía, en paradas y en su orden. Un grupo de misiones sin nombre y una nota
 * siguen en la parada anterior: no empiezan nada nuevo.
 */
export function pathStops(
  parts: readonly PartView[],
  { places = new Map(), body = false }: { places?: QuestPlaces; body?: boolean } = {},
): PathStop[] {
  const stops: PathStop[] = []
  let quests = 0
  let waiting: RichTextState[] = []
  const placed = (cards: readonly DofusQuestCard[]) =>
    cards.map((card): PathQuest => {
      quests += 1
      const scene = card.questIds?.map((id) => places.get(id)?.scene).find(Boolean)
      return { ...card, id: `m${quests}`, ...(scene && { scene }) }
    })
  const open = (stop: Omit<PathStop, 'id' | 'lead' | 'notes'>) => {
    stops.push({ id: `p${stops.length + 1}`, ...stop, lead: waiting, notes: [] })
    waiting = []
  }
  const achievement = (view: AchievementPartView, group?: string) => {
    const levels = cardLevels(view.quests)
    open({
      name: view.name,
      ...(view.href && { href: view.href }),
      ...(group && { group }),
      order: { number: 0, total: 0 },
      ...(levels && { levels }),
      ...(view.disabled && { preparing: true }),
      ...(view.note && { note: view.note }),
      quests: placed(view.quests),
    })
  }
  for (const part of parts) {
    const last = stops.at(-1)
    if (part.kind === 'achievement') achievement(part.achievement)
    else if (part.kind === 'metalogro') {
      part.achievements.forEach((view, index) => achievement(view, index ? undefined : part.name))
    } else if (part.kind === 'note') (last?.notes ?? waiting).push(part.text)
    else {
      const name = part.kind === 'quests' ? part.title : undefined
      const cards = placed(part.kind === 'quests' ? part.quests : [part.quest])
      if (!name && last) last.quests.push(...cards)
      else open({ ...(name && { name }), quests: cards })
    }
  }
  if (body) open({ body: true, quests: [] })
  // Solo notas: una parada sin nombre las enseña igual.
  else if (waiting.length) open({ quests: [] })
  const numbered = stops.filter((stop) => stop.order)
  numbered.forEach((stop, index) => {
    stop.order = { number: index + 1, total: numbered.length }
  })
  return stops
}

/** Una parada de la barra: adónde baja y cómo se llama. */
export interface BarStop {
  id: string
  label: string
}

/** Con varias paradas, una por parada; con una sola, una por misión; con nada que elegir, ninguna. */
export function barStops(stops: readonly PathStop[], bodyLabel = ''): BarStop[] {
  if (stops.length > 1) {
    return stops.map(({ id, name, body, quests }) => ({
      id,
      label: name ?? (body ? bodyLabel : (quests[0]?.title ?? '')),
    }))
  }
  const quests = stops[0]?.quests ?? []
  return quests.length > 1 ? quests.map(({ id, title }) => ({ id, label: title })) : []
}
