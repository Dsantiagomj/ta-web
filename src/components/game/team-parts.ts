// Las piezas de DOM que comparten la isla de «Mi equipo» (team-island.ts) y la de «¿Con quién
// juegas?» (guide-who.ts, play-select.ts).

import type { Character } from '@/lib/checklists/progress/character'
import type { QuestMark } from '@/lib/checklists/progress/quest-mark'

export const CHECK =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'

/** Un nodo de la isla: `data-tm` dice que es suyo, y así los quita todos al apagarse. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  node.dataset.tm = ''
  if (text !== undefined) node.textContent = text
  return node
}

export function makeButton(className: string, text?: string): HTMLButtonElement {
  const button = make('button', className, text)
  button.type = 'button'
  return button
}

/** La cabeza de un personaje: su imagen, o su inicial si su clase no tiene cabeza. */
export function face(c: Character): HTMLElement {
  if (c.head) {
    const img = document.createElement('img')
    img.className = 'tm-face'
    img.src = c.head
    img.alt = ''
    img.width = 64
    img.height = 64
    return img
  }
  const initial = document.createElement('span')
  initial.className = 'tm-face tm-face--initial'
  initial.textContent = c.name.slice(0, 1).toUpperCase()
  return initial
}

/** Lo que cambia en un personaje: qué misiones, y si se marcan o se desmarcan. */
export interface Target {
  c: Character
  ids: number[]
  on: boolean
}

/** Lo que la isla del equipo sabe y hace, para la guía de una misión. */
export interface Team {
  /** Si la hizo: el activo, por su progreso del navegador; los demás, por lo que dice la cuenta. */
  did(c: Character, mark: QuestMark): boolean
  /** El cambio que pide ese personaje: marcarla o desmarcarla. */
  flip(c: Character, mark: QuestMark): Target
  /** Guarda, repinta y lo dice con «Deshacer». Devuelve los que se guardaron. */
  change(targets: Target[], quest: string, who?: (saved: Target[]) => string): Promise<Target[]>
}
