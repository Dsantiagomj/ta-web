// Lo que se hace para conseguir un Dofus, para el índice /guias-dofus (DESIGN.md, Dofus guides
// index): el camino que acaba en el huevo. Sale de las mismas partes que su página (partViews),
// así que las dos dicen lo mismo, y cada parada lleva a la suya en esa página (pathStops). Código puro.

import type { PartView } from './page'
import { pathStops, type PathQuest, type PathStop } from './path-view'
import { dofusIndexStrings as i, dofusPageStrings as s } from './strings'

/** Una parada del camino: un logro o una misión. */
export interface DofusStep {
  name: string
  /** Su sitio en la guía del Dofus. */
  href: string
  /** «4 misiones», en un logro. */
  meta?: string
  /** El icono del logro; una misión lleva el de misión. */
  icon?: string
}

export interface DofusSteps {
  title: string
  /** La página del logro, si el título es su nombre. */
  href?: string
  steps: DofusStep[]
  /** Las misiones que la guía pide además de las de sus logros. */
  more: number
  /** La dirección de su checklist, si está publicada. */
  checklist?: string
}

/** Los logros en orden o, con uno solo, sus misiones; sin logros, las misiones sueltas. */
export function dofusSteps(parts: readonly PartView[], slug: string): DofusSteps {
  const at = ({ id }: PathStop | PathQuest) => `/${slug}#${id}`
  const questStep = (quest: PathQuest): DofusStep => ({ name: quest.title, href: at(quest) })
  const achievements = parts.flatMap((part) =>
    part.kind === 'achievement'
      ? [part.achievement]
      : part.kind === 'metalogro'
        ? part.achievements
        : [],
  )
  const more = parts
    .flatMap((part) =>
      part.kind === 'quests' ? part.quests : part.kind === 'quest' ? [part.quest] : [],
    )
    .filter((quest) => quest.kind !== 'link').length
  const stops = pathStops(parts)
  const [only] = achievements
  if (!only) {
    if (more === 0) {
      return { title: i.how, steps: [{ name: i.followGuide, href: `/${slug}` }], more }
    }
    const quests = stops.flatMap((stop) => stop.quests).filter((quest) => quest.kind !== 'link')
    return { title: i.quests(more), steps: quests.map(questStep), more: 0 }
  }
  // Las paradas de los logros van en su mismo orden.
  const own = stops.filter((stop) => stop.order)
  if (achievements.length === 1 && only.quests.length > 0) {
    const { name, href, quests } = only
    return {
      title: name,
      ...(href && { href }),
      // Las que Torre añade después siguen en la misma parada: se cuentan aparte.
      steps: own[0]!.quests.slice(0, quests.length).map(questStep),
      more,
    }
  }
  return {
    title: s.partsHeading(achievements.length),
    steps: achievements.map(({ name, quests, icon }, index) => ({
      name,
      href: at(own[index]!),
      ...(quests.length > 0 && { meta: s.quests(quests.length) }),
      ...(icon && { icon: icon.src }),
    })),
    more,
  }
}
