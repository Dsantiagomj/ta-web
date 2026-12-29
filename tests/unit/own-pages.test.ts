import { describe, expect, it } from 'vitest'

import { searchIndex, SECTIONS } from '@/components/site/nav'
import { ownPages, sectionPages } from '@/components/site/own-pages'
import { heroResults, searchSite, siteEntries } from '@/components/site/search'
import { contentRows } from '@/lib/search/read-index'

// Las páginas propias de la web (juegos, tablero, planificador…) se encuentran en las tres
// búsquedas: la de la cabecera, la de la portada y /buscar.

const ALL = { MEMBERS_ENABLED: '1', BOARD_ENABLED: '1', TRADES_ENABLED: '1' }
const hrefs = (env: Record<string, string>) => ownPages(env).map((page) => page.href)

/** Lo que encuentra la portada (y /buscar), con el índice que arma el servidor. */
function hero(query: string, env = ALL) {
  const pages = [...sectionPages(SECTIONS), ...ownPages(env)]
  const content = contentRows(searchIndex([], [], pages))
  return heroResults(siteEntries({ guides: [], content }), query)
}

/** Lo que encuentra la cabecera, con las secciones y las páginas del menú. */
const header = (query: string) =>
  searchSite(searchIndex([], [], ownPages(ALL)), siteEntries({ guides: [] }), query)
    .groups.flatMap((group) => group.items)
    .map((item) => item.href)

const WANTED = [
  ['almanax', '/almanax'],
  ['juegos', '/juegos'],
  ['adivina el mapa', '/juegos/mapa'],
  ['tablero', '/tablero'],
  ['premium', '/premium'],
  ['planificador', '/planificador'],
  ['novedades', '/novedades'],
  ['intercambio', '/intercambios'],
  ['checklists', '/checklists'],
] as const

describe('las páginas propias en la búsqueda', () => {
  it.each(WANTED)('«%s» lleva a %s, en la portada y en la cabecera', (query, href) => {
    expect(hero(query).items.map((item) => item.href)).toContain(href)
    expect(header(query)).toContain(href)
    // Una vez sola: lo que ya es una sección del menú no sale también como página.
    expect(header(query).filter((found) => found === href)).toHaveLength(1)
  })

  it('lo que está apagado no se nombra', () => {
    expect(hrefs({})).toEqual(expect.arrayContaining(['/premium', '/novedades']))
    for (const href of ['/tablero', '/intercambios', '/planificador']) {
      expect(hrefs({})).not.toContain(href)
      expect(hrefs(ALL)).toContain(href)
    }
    expect(hrefs({ MEMBERS_ENABLED: '1' })).toContain('/planificador')
    expect(hrefs({ MEMBERS_ENABLED: '1' })).not.toContain('/tablero')
  })

  it('en la beta de las cuentas tampoco: la búsqueda es pública', () => {
    const beta = hrefs({ ...ALL, MEMBERS_BETA: '1' })
    expect(beta).toEqual(hrefs({}))
  })

  it('las secciones, con el nombre de «Navegación» y sin las que aún no tienen páginas', () => {
    const [first, ...rest] = SECTIONS
    const pages = sectionPages([{ ...first, title: 'Todas las guías' }, ...rest])
    expect(pages[0]).toMatchObject({ name: 'Todas las guías', href: first.href })
    expect(pages.map((page) => page.name)).not.toContain('Clases')
  })
})
