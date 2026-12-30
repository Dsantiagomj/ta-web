// Lo que la ventana «Encima del juego» de un Dofus enseña, leído de su guía ya pintada (DofusPath.tsx) y de
// lo que la isla de Premium (path-progress.ts) marca encima. La ventana no lleva su propio progreso:
// marca con los botones de la página, y así valen el personaje o el equipo con quien se juega y
// la sincronización, igual que en la página.

import { absolutize } from './read-guide'

export interface PathQuest {
  /** Su fila en la página: `m4`. */
  id: string
  name: string
  /** «Nivel 20», o lo que diga su fila. */
  facts: string
  /** Su logro, en `stops`. */
  stop: number
  /** Sus guías en la web, en URL absoluta; una fila puede enlazar varias, o ninguna. */
  guides: { name: string; href: string }[]
  /** Se puede marcar como hecha; las demás solo se leen. */
  marks: boolean
  done: boolean
}

export interface DofusPathRead {
  stops: string[]
  quests: PathQuest[]
  /** Cada fila de lo que pide el Dofus entero, en HTML. */
  needs: string[]
}

const textOf = (node: Element | null) => node?.textContent.trim() ?? ''

/** Un enlace suelto entre las misiones no es una de ellas (DofusQuests.tsx). */
const QUESTS = '.dquest:not([data-link])'

function readRow(row: HTMLElement, stop: number): PathQuest {
  const name = row.querySelector('.dquest__name')
  const guides = [...(name?.querySelectorAll('a') ?? [])]
    .filter((link) => link.origin === location.origin)
    .map((link) => ({ name: textOf(link), href: link.href }))
  return {
    id: row.id,
    name: textOf(name),
    facts: textOf(row.querySelector('small')),
    stop,
    guides,
    marks: row.dataset.q !== undefined,
    done: row.hasAttribute('data-done'),
  }
}

export function readDofus(root: ParentNode): DofusPathRead {
  const stops = [...root.querySelectorAll('.dstop')].filter((stop) => stop.querySelector(QUESTS))
  return {
    stops: stops.map((stop) => textOf(stop.querySelector('.dstop__t'))),
    quests: stops.flatMap((stop, index) =>
      [...stop.querySelectorAll<HTMLElement>(QUESTS)].map((row) => readRow(row, index)),
    ),
    needs: [...root.querySelectorAll('.dprep__needs .dneeds__row')].map((row) => {
      const copy = row.cloneNode(true) as Element
      absolutize(copy)
      return copy.innerHTML.trim()
    }),
  }
}

type Progress = Pick<PathQuest, 'marks' | 'done'>
const pending = ({ marks, done }: Progress) => marks && !done

/** Dónde abre la ventana: la primera que falta por marcar, o el principio. */
export const startQuest = (quests: readonly Progress[]) => Math.max(0, quests.findIndex(pending))

/**
 * La que sigue a `from`: la próxima sin hacer, también las que solo se leen; sin ninguna después, la
 * primera que quedó por marcar. -1: ya están todas.
 */
export function nextQuest(quests: readonly Progress[], from: number): number {
  const after = quests.findIndex(({ done }, index) => index > from && !done)
  return after >= 0 ? after : quests.findIndex(pending)
}

/** El dibujo del botón: el lugar del Dofus y quien da la misión que toca. */
export function readScene(root: ParentNode) {
  const source = (image: HTMLImageElement | null | undefined) =>
    image?.currentSrc || image?.getAttribute('src') || undefined
  const row = [...root.querySelectorAll(QUESTS)].find((one) => !one.hasAttribute('data-done'))
  return {
    place: source(root.querySelector<HTMLImageElement>('.dback__place img')),
    who: source(row?.querySelector<HTMLImageElement>('.dquest__npc:not(.dquest__npc--icon) img')),
  }
}
