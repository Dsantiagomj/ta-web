import { IndexPills } from '@/components/site/IndexPills'
import { searchIndex } from '@/components/site/nav'
import { SearchForm } from '@/components/site/SearchForm'
import { SideScene } from '@/components/site/side/SideScene'
import { ButtonLink } from '@/components/ui/Button'

import { loadNavigation } from './site-data'
import { notFoundStrings as s } from './strings'

/**
 * La 404 del sitio público (DESIGN.md, Layout: Error pages): el buscador de /buscar, que
 * funciona sin JavaScript, los índices de «Navegación» y, al lado, una aventurera perdida. Next añade noindex a esta respuesta. También mete este contenido en los datos de
 * cada página del sitio, por si acaba en 404: que siga siendo corto y sin islas.
 */
export default async function NotFound() {
  const { sections } = await loadNavigation()
  return (
    <main id="contenido" className="side">
      <div className="side__col">
        <h1 className="side__t">{s.title}</h1>
        <p className="side__l">{s.lead}</p>
        <SearchForm />
        <IndexPills index={searchIndex([], [], [], sections)} />
        <p>
          {/* Enlace normal: la portada llega con la transición entre páginas (DESIGN.md, Motion). */}
          <ButtonLink variant="secondary" href="/">
            {s.home}
          </ButtonLink>
        </p>
      </div>
      <SideScene place="cave" voice={s.voice} />
    </main>
  )
}
