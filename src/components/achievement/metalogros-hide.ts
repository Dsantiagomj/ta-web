// Lo que se esconde en /metalogros con «Ocultar los hechos» (Premium; metalogros-progress.ts, que ya dejó
// en el DOM qué está hecho): los logros con su círculo marcado, las misiones de Alineamiento, las zonas
// terminadas y los grupos que se quedan sin ninguna. Nunca algo que no se sepa si está hecho.

import { achievementProgressStrings as s } from '@/lib/achievements/progress-strings'
import { levelsIn, startsIn } from '@/lib/achievements/metalogros-levels'

import { hideDone } from './hide-done'

export interface MetalogrosHide {
  readonly on: boolean
  /** Pone el interruptor en su sitio y esconde lo hecho. */
  paint(): void
  stop(): void
}

const all = (scope: ParentNode, selector: string) => [
  ...scope.querySelectorAll<HTMLElement>(selector),
]

export function metalogrosHide(root: HTMLElement, repaint: () => void): MetalogrosHide {
  const hide = hideDone(s.hideDone, repaint)
  const find = root.querySelector<HTMLElement>('.wm__find')!
  const none = document.createElement('p')
  none.className = 'hd-none'
  none.setAttribute('role', 'status')

  /** Con qué ciudad se cuenta un logro de Alineamiento. */
  const cityOf = (zone: HTMLElement) =>
    all(zone, '.wm-cities input').find((input) => (input as HTMLInputElement).checked) as
      HTMLInputElement | undefined
  const isDone = (goal: HTMLElement, city: string | undefined) =>
    city
      ? goal.querySelector(`.wm-quests[data-of="${city}"][data-done]`) !== null
      : goal.querySelector(':scope > .mt-do[aria-pressed="true"]') !== null

  const band = () =>
    (all(find, '.wm-level input') as HTMLInputElement[]).find(({ checked }) => checked)?.value ?? ''

  /** Lo que se va: en cada zona, sus logros hechos y, si no le queda ninguno, ella y su grupo. */
  function doneThings() {
    const gone = new Set<HTMLElement>()
    if (!hide.on) return gone
    const level = band()
    for (const zone of all(root, '.wm-zone')) {
      const city = cityOf(zone)?.value
      const goals = all(zone, '.wm-goal')
      const left = goals.filter((goal) => !isDone(goal, city))
      for (const goal of goals) if (!left.includes(goal)) gone.add(goal)
      for (const quest of all(zone, '.wm-quests li[data-done]')) gone.add(quest)
      const orders = zone.querySelector<HTMLElement>('.wm-orders')
      const theirs = orders ? all(orders.nextElementSibling!, '.wm-goal') : []
      if (orders && theirs.every((goal) => gone.has(goal))) gone.add(orders)

      const row = root.querySelector<HTMLElement>(`.wm-row[data-zone="${CSS.escape(zone.id)}"]`)
      const inLevel = goals.filter(
        (goal) => goal.dataset.off === undefined && startsIn(levelsIn(goal.dataset.levels), level),
      )
      // Terminada, o con un nivel elegido y ya hecho todo lo que empieza en él.
      const finished =
        row?.dataset.full !== undefined
          ? left.every((goal) => !goal.querySelector(':scope > .mt-do'))
          : level !== '' && inLevel.length > 0 && inLevel.every((goal) => gone.has(goal))
      if (!finished) continue
      if (row) gone.add(row.parentElement!)
      for (const pin of all(root, `.wm-pin[data-zone="${CSS.escape(zone.id)}"]`)) gone.add(pin)
    }
    for (const list of all(root, '.wm__lists > .wm-list')) {
      if (all(list, 'li').every((li) => li.hidden || gone.has(li))) gone.add(list)
    }
    return gone
  }

  const opened = () =>
    root.dataset.open ? root.querySelector<HTMLElement>(`#${CSS.escape(root.dataset.open)}`) : null

  /** Fuera, bajo el nivel; en una zona, sobre sus logros. Donde no hay nada que marcar, no sale. */
  function place() {
    const zone = opened()
    if (!zone) {
      if (hide.node.parentElement !== find) find.append(hide.node)
      return
    }
    const list = zone.querySelector<HTMLElement>('.wm-goals')
    if (!list || !zone.querySelector('.mt-do')) return hide.node.remove()
    if (list.previousElementSibling !== hide.node) list.before(hide.node)
  }

  /** Dentro de la zona abierta: si no queda ninguno, se dice; y en Alineamiento, uno desplegado. */
  function settle() {
    root.toggleAttribute('data-hiding', hide.on)
    const zone = opened()
    const goals = zone ? all(zone, '.wm-goal') : []
    const seen = goals.filter((goal) => !goal.hidden && goal.dataset.gone === undefined)
    const empty = hide.on && seen.length === 0 && goals.some((goal) => goal.dataset.gone === '')
    const text = goals.some((goal) => goal.hidden) ? s.hiddenHere : s.allHidden
    if (!empty) none.remove()
    else {
      if (none.textContent !== text) none.textContent = text
      const last = all(zone!, '.wm-goals').at(-1)!
      if (last.nextElementSibling !== none) last.after(none)
    }
    const folds = (list: HTMLElement[]) => list.flatMap((goal) => all(goal, ':scope > details'))
    const open = (it: HTMLElement) => (it as HTMLDetailsElement).open
    const [firstLeft] = folds(seen)
    if (hide.on && firstLeft && !folds(seen).some(open) && folds(goals).some(open)) {
      ;(firstLeft as HTMLDetailsElement).open = true
    }
  }

  const paint = () => {
    place()
    hide.apply(doneThings(), settle)
  }
  // El nivel y los buscadores esconden con `hidden`: un grupo puede quedarse vacío entre los dos.
  const filtered = new MutationObserver(paint)
  filtered.observe(root, { subtree: true, attributeFilter: ['hidden'] })
  return {
    get on() {
      return hide.on
    },
    paint,
    stop() {
      filtered.disconnect()
      hide.node.remove()
      none.remove()
    },
  }
}
