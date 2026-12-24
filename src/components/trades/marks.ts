// Lo que dicen de los intercambios las tarjetas de la lista del Ocre: cuántas personas ofrecen un alma
// que falta, y cuántas se ofrecen de una repetida. Se pinta sobre el HTML del servidor, como el contador
// (src/components/checklist/souls-counter.ts): React es dueño de las tarjetas y aquí nada se mueve.
import { soulCount } from '@/lib/checklists/progress/soul-count'
import type { OwnedSouls } from '@/lib/checklists/progress/souls-shown'

import { tradeButtonStrings as s } from './button-strings'
import type { TradeSummary } from './types'

/** Lo que va en la tarjeta: cuánta gente la ofrece, cuántas se ofrecen, o nada. */
export type Mark = ['chip' | 'badge', number] | null

export function markOf(
  id: number,
  { offers, kept }: Pick<TradeSummary, 'offers' | 'kept'>,
  owned: OwnedSouls,
  premium: boolean,
): Mark {
  const count = soulCount(owned, id)
  if (count === 0) return offers[id] ? ['chip', offers[id]] : null
  const spare = kept && premium ? count - 1 - (kept[id] ?? 0) : 0
  return spare > 0 ? ['badge', spare] : null
}

function draw(card: HTMLElement, mark: Mark, onChip?: () => void) {
  const old = card.querySelector<HTMLElement>('[data-it-mark]')
  const key = mark?.join(':')
  if (old?.dataset.itMark === key) return
  // Se marcó el alma desde su propio aviso: el foco va a su casilla y no se pierde.
  if (old?.contains(document.activeElement)) {
    card.querySelector<HTMLElement>('[data-sl-own]')?.focus({ preventScroll: true })
  }
  old?.remove()
  if (!mark) return
  const [kind, n] = mark
  const chip = kind === 'chip'
  const node = document.createElement(chip ? 'button' : 'span')
  node.className = `it-${kind}`
  node.dataset.itMark = key
  node.textContent = chip ? s.chip(n) : s.badge(n)
  // Lo que se ve y, para quien no ve la tarjeta, de qué alma.
  if (chip) {
    const name = card.querySelector('.sl-soul__n')?.textContent
    node.setAttribute('aria-label', `${s.chip(n)}: ${name}`)
    if (onChip) node.onclick = onChip
  }
  card.append(node)
}

const cards = () => document.querySelectorAll<HTMLElement>('.sl-soul[data-soul]')
const list = () => document.querySelector<HTMLElement>('.sl-win')

/**
 * Pone al día las tarjetas; `onChip`, al pulsar «La ofrece 1». Sin `summary` o sin saber qué almas se
 * tienen, no dicen nada.
 */
export function paintMarks(
  summary: TradeSummary | null,
  owned: OwnedSouls | null,
  premium: boolean,
  onChip: (id: number) => void,
): void {
  // Las tarjetas crecen todas igual, con aviso o sin él.
  list()?.toggleAttribute('data-it', true)
  for (const card of cards()) {
    const id = Number(card.dataset.soul)
    draw(card, summary && owned && markOf(id, summary, owned, premium), () => onChip(id))
  }
}

export function clearMarks(): void {
  list()?.removeAttribute('data-it')
  for (const card of cards()) draw(card, null)
}
