import { DOFUS_WAY_KEY } from '@/lib/browser-storage/dofus-keys'
import { sessionStore, writeText } from '@/lib/browser-storage/storage'
import type { DofusWay, WayQuest } from '@/lib/dofus-guides/way'

const all = <T extends HTMLElement>(root: ParentNode, selector: string) => [
  ...root.querySelectorAll<T>(selector),
]
/** Las páginas de esta web que enlaza una fila. */
const hrefsOf = (element: Element) =>
  all<HTMLAnchorElement>(element, 'a')
    .filter((link) => link.origin === location.origin)
    .map((link) => link.pathname)
const textOf = (element: Element | null) => element?.textContent.trim() ?? ''

function questOf(row: HTMLElement, stop: string): WayQuest {
  const { scene, q } = row.dataset
  const giver = row.querySelector<HTMLImageElement>('.dquest__npc:not(.dquest__npc--icon) img')
  return {
    id: row.id,
    stop,
    title: textOf(row.querySelector('.dquest__name')),
    hrefs: hrefsOf(row.querySelector('.dquest__name')!),
    meta: textOf(row.querySelector('small')),
    ...(scene && { scene: Number(scene) }),
    ...(giver && { giver: giver.getAttribute('src')! }),
    ...(q && { marks: q }),
  }
}

/**
 * Apunta en la pestaña el camino de la guía que se está viendo, para seguirlo dentro de sus misiones
 * (way.ts). Lo lee de lo que pintó el servidor: la página no lo lleva dos veces.
 */
export function recordWay(root: HTMLElement, scenes: readonly string[]) {
  const image = (selector: string) => root.querySelector<HTMLImageElement>(`${selector} img`)
  const source = (selector: string) => image(selector)?.getAttribute('src') ?? ''
  const way: DofusWay = {
    slug: location.pathname.slice(1),
    name: textOf(root.querySelector('.darr__n')),
    color: root.style.getPropertyValue('--egg'),
    egg: source('.dbar__egg'),
    art: source('.dback__egg'),
    place: image('.dback__place')?.srcset ?? '',
    scenes: [...scenes],
    stops: all<HTMLAnchorElement>(root, '.dbar__stops a[title]:not(.dbar__start, .dbar__egg)').map(
      (link) => ({ id: link.hash.slice(1), name: link.title }),
    ),
    quests: all(root, '.dstop').flatMap((stop) =>
      all(stop, '.dquest:not([data-link])').map((row) => questOf(row, stop.id)),
    ),
    before: all(root, '.dprep__quest').flatMap(hrefsOf),
  }
  // Aquí solo se escribe: quien lo lee (way.ts) no baja con la guía.
  writeText(sessionStore(), DOFUS_WAY_KEY, JSON.stringify(way))
}
