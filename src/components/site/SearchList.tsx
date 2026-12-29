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

/**
 * Los resultados del diálogo de búsqueda: sin texto, las secciones («Ir a»); con texto, los
 * grupos que encontró. La isla de la cabecera carga este módulo con import() al abrir la
 * búsqueda, junto con search.ts, para no sumar peso a las páginas de guía. El icono de la
 * puerta llega de la isla: si este módulo importara icons.tsx, la isla lo descargaría entero.
 */
export function SearchList({
  index,
  groups,
  query,
  door,
}: {
  index: SearchEntry[]
  groups: SearchGroup[]
  query: string
  door: ReactNode
}) {
  // En /buscar y en la 404 hay dos listas: la de la página y la del diálogo de la cabecera.
  const id = useId()
  const terms = words(query)
  const shown = query.trim()
    ? groups
    : [{ type: 'seccion' as const, items: index.filter((e) => e.type === 'seccion') }]
  return (
    <div className="sdlg__list">
      {shown.map((group) => (
        <section key={group.type} aria-labelledby={`${id}-${group.type}`}>
          <h2 className="sdlg__h" id={`${id}-${group.type}`}>
            {query.trim() ? s.types[group.type] : s.goTo}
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
