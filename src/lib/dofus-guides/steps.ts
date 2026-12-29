// Lo que se hace para conseguir un Dofus, para el índice /guias-dofus (DESIGN.md, Dofus guides
// index): el camino que acaba en el huevo. Sale de las mismas partes que su página (partViews),
// así que las dos dicen lo mismo. Código puro.

import type { AchievementPartView, DofusQuestCard, PartView } from './page'
import { dofusIndexStrings as i, dofusPageStrings as s } from './strings'

/** Una parada del camino: un logro o una misión. */
export interface DofusStep {
  name: string
  href?: string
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

const questStep = (quest: DofusQuestCard): DofusStep => {
  const href = quest.href ?? quest.links?.find((link) => link.href)?.href
  return { name: quest.title, ...(href && { href }) }
}

const achievementStep = (view: AchievementPartView): DofusStep => ({
  name: view.name,
  ...(view.href && { href: view.href }),
  ...(view.quests.length > 0 && { meta: s.quests(view.quests.length) }),
  ...(view.icon && { icon: view.icon.src }),
})

/** Los logros en orden o, con uno solo, sus misiones; sin logros, las misiones sueltas. */
export function dofusSteps(parts: readonly PartView[], slug: string): DofusSteps {
  const achievements = parts.flatMap((part) =>
    part.kind === 'achievement'
      ? [part.achievement]
      : part.kind === 'metalogro'
        ? part.achievements
        : [],
  )
  const loose = parts.flatMap((part) =>
    part.kind === 'quests'
      ? part.quests.filter((quest) => quest.kind !== 'link')
      : part.kind === 'quest'
        ? [part.quest]
        : [],
  )
  const [only] = achievements
  if (!only) {
    if (loose.length === 0) {
      return { title: i.how, steps: [{ name: i.followGuide, href: `/${slug}` }], more: 0 }
    }
    return { title: i.quests(loose.length), steps: loose.map(questStep), more: 0 }
  }
  const more = loose.length
  if (achievements.length === 1 && only.quests.length > 0) {
    const { name, href } = only
    return { title: name, ...(href && { href }), steps: only.quests.map(questStep), more }
  }
  return {
    title: s.partsHeading(achievements.length),
    steps: achievements.map(achievementStep),
    more,
  }
}
