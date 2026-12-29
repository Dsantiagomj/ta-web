// El buscador de bonus: qué días del año casan con lo escrito y con un tipo. Código puro.
import { fold } from '@/lib/text/fold'

import type { BonusGroup } from './bonus-groups'
import type { AlmanaxDay } from './types'

export interface BonusQuery {
  text: string
  /** El tipo de bonus; `null` si valen todos. */
  group: BonusGroup | null
}

/** Los días con todas las palabras en su nombre, lo que dan o su ofrenda, y de ese tipo. */
export function searchDays(days: AlmanaxDay[], { text, group }: BonusQuery): AlmanaxDay[] {
  const words = fold(text).split(/\s+/).filter(Boolean)
  return days.filter((day) => {
    if (group && day.group !== group) return false
    const content = fold(`${day.type} ${day.bonus} ${day.item}`)
    return words.every((word) => content.includes(word))
  })
}

/** El primer día de cada tipo, por fecha. */
export function nextOfEach(days: AlmanaxDay[]): AlmanaxDay[] {
  const seen = new Set<BonusGroup>()
  return days.filter(({ group }) => !seen.has(group) && seen.add(group))
}
