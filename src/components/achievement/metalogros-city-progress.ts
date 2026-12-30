// Lo que lleva cada uno en Alineamiento (Premium; metalogros-progress.ts): un círculo por misión, lo que
// falta de cada rango en cada ciudad y cuánto lleva de la elegida. Un paso puede tener varias misiones
// (el 55 de Brakmar): cuenta cuando están todas.

import { METALOGROS_CITY_KEY } from '@/lib/browser-storage/metalogros-keys'
import { readText, sessionStore } from '@/lib/browser-storage/storage'
import { achievementProgressStrings as s } from '@/lib/achievements/progress-strings'
import type { IsDone } from '@/lib/achievements/completion'
import type { Character } from '@/lib/checklists/progress/character'
import { isMarkDone, parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'

import { pickCity } from './metalogros-cities'

/** Con quién se juega; `null`, el progreso de este navegador. */
export type Who = (Character | null)[]

interface Quest {
  row: HTMLElement
  name: string
  mark: QuestMark
}

/** Las misiones de un rango o de una orden en una ciudad. */
interface Part {
  city: string
  box: HTMLElement
  /** Lo que dice debajo del nombre, y lo que decía el servidor: «Misiones 1 a 10». */
  meta: HTMLElement
  range: string
  /** Basta con una: la de tu orden. */
  order: boolean
  quests: Quest[]
  steps: QuestMark[][]
}

function partOf(box: HTMLElement): Part {
  const fold = box.closest<HTMLElement>('details')!
  const city = box.dataset.of!
  const meta = fold.querySelector<HTMLElement>(`.wm-goal__m [data-of="${city}"]`)!
  const order = fold.dataset.order !== undefined
  const steps = new Map<string, QuestMark[]>()
  const quests = [...box.querySelectorAll<HTMLElement>('li')].flatMap((row, at): Quest[] => {
    const step = row.getAttribute('value') ?? `fila ${at}`
    // Una sin misión conocida nunca está hecha, y así su rango tampoco.
    const mark = parseQuestMark(row.dataset.q ?? '')
    steps.set(step, [...(steps.get(step) ?? []), mark])
    const name = (row.querySelector('a') ?? row.querySelector('.wm-quests__t')!).textContent!
    return mark.ids.length > 0 ? [{ row, name, mark }] : []
  })
  return { city, box, meta, range: meta.textContent!, order, quests, steps: [...steps.values()] }
}

export interface CityProgress {
  /** Las misiones que hay que saber de cada uno. */
  ids: number[]
  /** Pinta todo y devuelve cuántos pasos llevan todos en la ciudad elegida. */
  paint(who: Who, has: (c: Character | null) => IsDone, active: Character | null): Progress
  stop(): void
}
export interface Progress {
  done: number
  total: number
}

/** Null si la zona no reparte sus logros por ciudades. */
export function cityProgress(
  section: HTMLElement,
  { circle, repaint }: { circle: (quest: Quest, on: boolean) => void; repaint: () => void },
): CityProgress | null {
  const box = section.querySelector<HTMLElement>('.wm-cities')
  if (!box) return null
  const parts = [...section.querySelectorAll<HTMLElement>('.wm-quests')].map(partOf)
  const inputs = [...box.querySelectorAll<HTMLInputElement>('input')]
  /** Si la ciudad la eligió alguien, y no `follow`. */
  let picked = readText(sessionStore(), METALOGROS_CITY_KEY) !== null
  let following = false
  const onChange = () => {
    if (following) return
    picked = true
    repaint()
  }
  box.addEventListener('change', onChange)

  /** Cuántos pasos lleva de una parte y cuántos son. */
  const progress = ({ order, steps, quests }: Part, isDone: IsDone): Progress => {
    if (order)
      return { done: quests.some(({ mark }) => isMarkDone(mark, isDone)) ? 1 : 0, total: 1 }
    const done = steps.filter((marks) => marks.every((mark) => isMarkDone(mark, isDone)))
    return { done: done.length, total: steps.length }
  }
  const ranksOf = (city: string) => parts.filter((part) => part.city === city && !part.order)
  const walked = (city: string, isDone: IsDone) =>
    ranksOf(city).reduce((sum, part) => sum + progress(part, isDone).done, 0)

  /** La ciudad del personaje es la que lleva más avanzada, mientras nadie haya elegido otra. */
  const follow = (isDone: IsDone) => {
    if (picked) return
    const [first, second] = inputs.map(({ value }) => ({ value, done: walked(value, isDone) }))
    if (first!.done === second!.done) return
    following = true
    pickCity(section, first!.done > second!.done ? first!.value : second!.value)
    following = false
  }

  const textOf = (part: Part, who: Who, has: (c: Character | null) => IsDone) => {
    const each = who.map((c) => ({ c, ...progress(part, has(c)) }))
    const missing = each.filter(({ done, total }) => done < total)
    if (missing.length === 0) return s.cityDone
    if (who.length > 1) {
      return missing.length < who.length ? s.missing(missing.map(({ c }) => c!.name)) : part.range
    }
    const { done, total } = each[0]!
    return done > 0 ? s.cityLeft(total - done, total) : part.range
  }

  return {
    ids: parts.flatMap(({ quests }) => quests.flatMap(({ mark }) => [...mark.ids])),
    paint(who, has, active) {
      follow(has(active))
      for (const part of parts) {
        for (const quest of part.quests) {
          const on = who.every((c) => isMarkDone(quest.mark, has(c)))
          quest.row.toggleAttribute('data-done', on)
          circle(quest, on)
        }
        const text = textOf(part, who, has)
        const done = text === s.cityDone
        for (const node of [part.box, part.meta]) node.toggleAttribute('data-done', done)
        if (part.meta.textContent !== text) part.meta.textContent = text
      }
      const city = inputs.find(({ checked }) => checked)!.value
      const sums = ranksOf(city).flatMap(({ steps }) => steps)
      const all = sums.filter((marks) =>
        marks.every((mark) => who.every((c) => isMarkDone(mark, has(c)))),
      )
      return { done: all.length, total: sums.length }
    },
    stop: () => box.removeEventListener('change', onChange),
  }
}
