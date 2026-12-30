// El final de una misión que se abrió por el camino de un Dofus (DESIGN.md, Quest inside a Dofus path): lo que
// sigue es la siguiente de ese camino o, tras la última, su huevo. Fuera de React: la página, la
// misma para todos, ya está pintada, y esto solo baja cuando hay camino (PageEnhancements.tsx).

import { readKey, sessionStore } from '@/lib/browser-storage/storage'
import { dofusWayKey, type DofusWay, type WayQuest } from '@/lib/dofus-guides/way'

import { questWayStrings as s } from './quest-way-strings'

const ARROW =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
  'stroke-linejoin="round" aria-hidden="true"><path d="M3 8h9M8.5 4l4 4-4 4"/></svg>'

interface Next {
  href: string
  kicker: string
  title: string
  meta: string
  go: string
  scene: string
  art?: string
  egg?: boolean
}

/** Lo que sigue a la guía `path`: la otra de su fila, si enlaza varias, o la fila siguiente. */
function nextOf(way: DofusWay, path: string): Next {
  const guide = `/${way.slug}`
  const at = way.quests.findIndex(({ hrefs }) => hrefs.includes(path))
  const row: WayQuest | undefined = way.quests[at]
  const other = row ? row.hrefs.indexOf(path) + 1 : 0
  const more = !!row?.hrefs[other]
  const quest = more ? row : way.quests[at + 1]
  if (!quest) {
    return {
      href: `${guide}#fin`,
      kicker: s.atTheEnd,
      title: s.yours(way.name),
      meta: s.last,
      go: s.goEnd,
      scene: way.place,
      art: way.art,
      egg: true,
    }
  }
  const href = quest.hrefs[more ? other : 0]
  // Torre titula una fila con dos guías «Una - Otra»: aquí solo queda la otra.
  const titles = quest.title.split(' - ')
  // Con una sola parada, las de la barra son sus misiones: no empieza ningún logro.
  const stop = way.stops.find(({ id }) => id === quest.stop)
  const begins = at >= 0 && stop && quest.stop !== row!.stop
  return {
    href: href ?? `${guide}#${quest.id}`,
    kicker: (at < 0 ? s.begins : s.goesOn)(way.name),
    title: (more && titles.length === quest.hrefs.length && titles[other]) || quest.title,
    meta: [quest.meta && `${quest.meta}.`, begins && s.newStop(stop.name)]
      .filter(Boolean)
      .join(' '),
    go: href ? s.go : s.goPath,
    scene: quest.scene === undefined ? way.place : way.scenes[quest.scene]!,
    art: quest.giver,
  }
}

function make(tag: string, className: string, text = '') {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  return element
}

function picture(attributes: Partial<HTMLImageElement>) {
  return Object.assign(new Image(), { alt: '', ...attributes })
}

/** Pone en el final de esta misión lo que sigue en el camino. */
export function followWay() {
  const way = readKey(sessionStore(), dofusWayKey)
  const end = document.querySelector<HTMLElement>('.fin')
  if (!way || !end || document.documentElement.dataset.dofus !== way.slug) return
  const next = nextOf(way, location.pathname)

  const link = document.createElement('a')
  link.className = 'fin__next'
  link.href = next.href
  // La ventana de «Encima del juego» también sigue por aquí (overlay/read-guide.ts).
  if (!next.egg) link.dataset.nextQuest = ''
  const go = make('span', 'fin__go', next.go)
  go.insertAdjacentHTML('beforeend', ARROW)
  link.append(
    make('span', 'fin__kicker', next.kicker),
    make('span', 'fin__title', next.title),
    ...(next.meta ? [make('span', 'fin__meta', next.meta)] : []),
    go,
  )
  const old = end.querySelector('.fin__next')
  if (old) old.replaceWith(link)
  else (end.querySelector('.fin__done') ?? end.querySelector('.fin__land'))!.after(link)
  end.removeAttribute('data-only-done')

  end
    .querySelector('.fin__land')!
    .replaceChildren(picture({ srcset: next.scene, sizes: '100vw', loading: 'lazy' }))
  end.querySelector('.fin__giver')?.remove()
  if (!next.art) return
  const giver = make('div', next.egg ? 'fin__giver fin__giver--egg' : 'fin__giver')
  giver.ariaHidden = 'true'
  giver.append(picture({ src: next.art, loading: 'lazy' }))
  link.after(giver)
}
