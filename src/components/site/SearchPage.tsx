import { IndexPills } from './IndexPills'
import { DoorIcon } from './icons'
import type { SearchEntry } from './nav'
import { SearchForm } from './SearchForm'
import type { SearchPageView } from './search-page'
import { searchPageStrings as s } from './search-page-strings'
import { SearchList } from './SearchList'
import { StaticImg } from './StaticImg'

/** La línea de encima de los resultados o, sin ellos, la que lleva a los índices. */
function statusOf(view: SearchPageView, canGo: boolean): string {
  if (view.kind === 'results') {
    return view.groups.length || !canGo ? view.status : s.nothing(view.query)
  }
  const ask = view.kind === 'short' ? s.short : s.empty
  return canGo ? `${ask}${s.orGo}` : `${ask}.`
}

/**
 * /buscar (DESIGN.md, Layout: Search page): en el templo de los Dofus, Torre pregunta, el campo
 * lleva lo buscado y los resultados salen en un papel, en los grupos de la portada y con las filas
 * del diálogo de búsqueda; sin resultados, los índices del sitio. Todo en el servidor: es lo que ve
 * quien busca en la portada sin JavaScript.
 */
export function SearchPage({ view, index }: { view: SearchPageView; index: SearchEntry[] }) {
  const found = view.kind === 'results' && view.groups.length > 0
  return (
    <main id="contenido" className="srch">
      <StaticImg
        className="srch__bg"
        src="/img/inicio/templo-1710.avif"
        srcSet="/img/inicio/templo-900.avif 900w, /img/inicio/templo-1710.avif 1710w"
        sizes="100vw"
        fetchPriority="high"
      />
      <div className="srch__in">
        <div className="srch__ask">
          <StaticImg
            className="srch__torre"
            src="/img/torre/recorte.webp"
            width={160}
            height={160}
          />
          <h1 className="srch__t">{s.question}</h1>
          <SearchForm query={view.query} />
        </div>
        <div className="srch__paper">
          <p className="srch__st" role="status">
            {statusOf(view, index.length > 0)}
          </p>
          {found ? (
            <SearchList index={[]} groups={view.groups} query={view.query} door={<DoorIcon />} />
          ) : (
            <IndexPills index={index} />
          )}
        </div>
      </div>
    </main>
  )
}
