import { type ReactNode, useId } from 'react'

import type { SearchEntry } from './nav'
import { highlight, type SearchGroup, words } from './search'
import { searchResultStrings as s } from './search-result-strings'
import { StaticImg } from './StaticImg'

export { loadEntries, searchSite, searchStatus } from './search'

/** El nombre con lo que encaja en <mark>, como texto: nunca innerHTML. */
export function Highlighted({ name, terms }: { name: string; terms: string[] }) {
  return highlight(name, terms).map((part, i) =>
    part.mark ? (
      <mark key={i} className="hit">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  )
}

/** Las misiones más leídas, de zonas distintas (Umami, 28 días, leído el 2026-12-28). */
const MOST_READ = [
  'aqui-huele-a-gas',
  'leyenda-del-otono',
  'los-monologos-de-la-vacuna',
  'la-ciudad-del-mal-innombrable',
  'viaje-al-centro-del-wabbit',
  'esqueletos-y-amuletos',
]

/** Lo que se ve antes de escribir: lo más leído, cuando llega el índice, y las secciones. */
function starters(index: SearchEntry[], quests: SearchEntry[] = []): SearchGroup[] {
  const read = MOST_READ.flatMap((slug) => quests.find(({ href }) => href === `/${slug}`) ?? [])
  return [
    ...(read.length ? [{ type: 'mision' as const, items: read }] : []),
    { type: 'seccion', items: index.filter(({ type }) => type === 'seccion') },
  ]
}

const STARTERS: Partial<Record<SearchGroup['type'], string>> = {
  mision: s.mostRead,
  seccion: s.goTo,
}

/**
 * Los resultados del diálogo de búsqueda: sin texto, lo más leído y las secciones («Ir a»); con
 * texto, los grupos que encontró. La isla de la cabecera carga este módulo con import() al abrir la
 * búsqueda, junto con search.ts, para no sumar peso a las páginas de guía. El icono de la
 * puerta llega de la isla: si este módulo importara icons.tsx, la isla lo descargaría entero.
 */
export function SearchList({
  index,
  quests,
  groups,
  query,
  door,
}: {
  index: SearchEntry[]
  /** Las misiones del índice del servidor, para lo más leído. */
  quests?: SearchEntry[]
  groups: SearchGroup[]
  query: string
  door: ReactNode
}) {
  // En /buscar y en la 404 hay dos listas: la de la página y la del diálogo de la cabecera.
  const id = useId()
  const terms = words(query)
  const typed = !!query.trim()
  const shown = typed ? groups : starters(index, quests)
  return (
    <div className="sdlg__list">
      {shown.map((group) => (
        <section key={group.type} aria-labelledby={`${id}-${group.type}`}>
          <h2 className="sdlg__h" id={`${id}-${group.type}`}>
            {typed ? s.types[group.type] : STARTERS[group.type]}
          </h2>
          <ul role="list">
            {group.items.map((item) => (
              <li key={item.href + item.name}>
                <a href={item.href}>
                  <span className="site-well" aria-hidden="true">
                    {item.image ? (
                      <StaticImg
                        src={item.image.src}
                        width={26}
                        height={26}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      door
                    )}
                  </span>
                  <span className="sdlg__t">
                    <span>
                      <Highlighted name={item.name} terms={terms} />
                    </span>
                    {item.detail && <span className="sdlg__d">{item.detail}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
