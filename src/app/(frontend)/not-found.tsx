import { DoorIcon } from '@/components/site/icons'
import { searchIndex } from '@/components/site/nav'
import { SearchForm } from '@/components/site/SearchForm'
import { SearchList } from '@/components/site/SearchList'
import { ButtonLink } from '@/components/ui/Button'

import { loadNavigation } from './site-data'
import { notFoundStrings as s } from './strings'

/**
 * La 404 del sitio público (DESIGN.md, Layout: Error pages): el buscador de /buscar, que
 * funciona sin JavaScript, y los índices de «Navegación» con las filas «Ir a» del diálogo de
 * búsqueda. Next añade noindex a esta respuesta. También mete este contenido en los datos de
 * cada página del sitio, por si acaba en 404: que siga siendo corto y sin islas.
 */
export default async function NotFound() {
  const { sections } = await loadNavigation()
  const indexes = searchIndex([], [], [], sections)
  return (
    <main id="contenido" className="srch">
      <h1 className="srch__t">{s.title}</h1>
      <p className="text-lg text-ink-2">{s.lead}</p>
      <SearchForm />
      {indexes.length > 0 && (
        <SearchList index={indexes} groups={[]} query="" door={<DoorIcon />} />
      )}
      <p>
        {/* Enlace normal: la portada llega con la transición entre páginas (DESIGN.md, Motion). */}
        <ButtonLink variant="secondary" href="/">
          {s.home}
        </ButtonLink>
      </p>
    </main>
  )
}
