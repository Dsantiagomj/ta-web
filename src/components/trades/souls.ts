// Las almas de la lista del Ocre, para los intercambios: su nombre, su zona y su imagen. En la lista
// ya están pintadas y se leen de sus tarjetas; en /intercambios las manda la página.
import { soulMatches, soulQuery } from '@/lib/checklists/souls-search'
import { fold } from '@/lib/text/fold'

import { tradeStrings as s } from './strings'
import type { Soul } from './types'

export type Souls = { list: Soul[]; get: (id: number) => Soul }

/** Las más raras primero: las de las últimas etapas y, entre ellas, las de más nivel. */
export const byRare = (a: Soul, b: Soul): number =>
  b.stage - a.stage || (b.level ?? 0) - (a.level ?? 0) || a.id - b.id

export function soulsOf(list: Omit<Soul, 'search'>[] | Soul[]): Souls {
  const all = list
    .map((soul) => ({ search: fold(`${soul.name} ${soul.place}`), ...soul }))
    .sort(byRare)
  const byId = new Map(all.map((soul) => [soul.id, soul]))
  return {
    list: all,
    // Torre la quitó de la lista con un cambio a medias: sigue en él, sin sus datos.
    get: (id) =>
      byId.get(id) ?? {
        id,
        name: s.unknownSoul,
        place: '',
        level: null,
        stage: 0,
        image: null,
        search: '',
      },
  }
}

/** El ancho más estrecho de su imagen: aquí se ve pequeña. */
const thumbOf = (img: Element | null): string | null =>
  img?.getAttribute('srcset')?.split(' ')[0] ?? img?.getAttribute('src') ?? null

/** Las tarjetas de la lista. Cada alma tiene dos, por etapa y por región: vale una. */
export function soulsOnPage(root: ParentNode = document): Souls {
  const cards = new Map<number, Soul>()
  for (const card of root.querySelectorAll<HTMLElement>('.sl-soul[data-soul]')) {
    const id = Number(card.dataset.soul)
    if (cards.has(id)) continue
    const level = card.dataset.level ? Number(card.dataset.level) : null
    const place = card.querySelector('.sl-soul__m')?.textContent ?? ''
    cards.set(id, {
      id,
      name: card.querySelector('.sl-soul__n')?.textContent ?? '',
      // «Cráneo de Cristal · Nv. 50»: el nivel ya va aparte.
      place: level === null ? place : place.split(/\s·\s/).slice(0, -1).join(' · '),
      level,
      stage: Number(card.dataset.stage),
      image: thumbOf(card.querySelector('.sl-soul__img img')),
      search: card.dataset.search ?? '',
    })
  }
  return soulsOf([...cards.values()])
}

/** Las que casan con lo escrito, como el buscador de la lista; sin nada escrito, todas. */
export function findSouls<One extends Pick<Soul, 'search' | 'level'>>(
  list: readonly One[],
  text: string,
): One[] {
  const query = soulQuery(text)
  return list.filter((soul) => soulMatches(query, soul))
}
