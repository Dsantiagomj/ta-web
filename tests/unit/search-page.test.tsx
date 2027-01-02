// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { SearchEntry } from '@/components/site/nav'
import { heroResults, siteEntries } from '@/components/site/search'
import { SearchList } from '@/components/site/SearchList'
import { SearchPage } from '@/components/site/SearchPage'
import { searchPageQuery, searchPageView } from '@/components/site/search-page'
import type { SearchIndex } from '@/lib/search/guide-index'

// /buscar: la búsqueda de la portada sin JavaScript. El mismo índice, el mismo orden y los
// mismos grupos que la isla de la portada, pintados en el servidor.

const index: SearchIndex = {
  guides: [
    ['El ocre perdido', 'el-ocre-perdido', 'Logro del ocre', 60],
    ['Seis pies bajo tierra', 'seis-pies-bajo-tierra', null, 20],
  ],
  achievements: [['Almas del ocre', 'almas-del-ocre', 'Otomai', 3]],
  metalogros: [],
  content: [
    ['dofus', 'Dofus Ocre', '/dofus-ocre', '/img/huevo.webp'],
    ['pagina', 'Emotes', '/emotes', null],
  ],
}

const sections: SearchEntry[] = [{ type: 'seccion', name: 'Dofus', href: '/guias-dofus' }]

function render(node: React.ReactNode) {
  const holder = document.createElement('div')
  holder.innerHTML = renderToStaticMarkup(node)
  return holder
}

describe('searchPageQuery', () => {
  it('toma el primer q, sin espacios de sobra y con un tope de largo', () => {
    expect(searchPageQuery(undefined)).toBe('')
    expect(searchPageQuery('  ocre ')).toBe('ocre')
    expect(searchPageQuery(['ocre', 'otro'])).toBe('ocre')
    expect(searchPageQuery('a'.repeat(500))).toHaveLength(100)
  })
})

describe('searchPageView', () => {
  it('sin texto pide qué buscar; con una letra, otra más', () => {
    expect(searchPageView(null, '')).toEqual({ kind: 'empty', query: '' })
    expect(searchPageView(null, 'o')).toEqual({ kind: 'short', query: 'o' })
  })

  it('agrupa y ordena como la búsqueda de la portada', () => {
    const view = searchPageView(index, 'ocre')
    const hero = heroResults(siteEntries(index), 'ocre')
    expect(view).toEqual({
      kind: 'results',
      query: 'ocre',
      groups: hero.groups,
      status: hero.status,
    })
    expect(view.kind === 'results' && view.groups.map((g) => g.type)).toEqual([
      'mision',
      'logro',
      'dofus',
    ])
  })

  it('sin resultados lo dice con la línea de la portada', () => {
    const view = searchPageView(index, 'zzz')
    expect(view).toMatchObject({ kind: 'results', groups: [] })
    expect(view.kind === 'results' && view.status).toContain('«zzz»')
  })
})

describe('SearchPage', () => {
  it('un formulario que vuelve a /buscar con el texto buscado', () => {
    const page = render(<SearchPage view={searchPageView(index, 'ocre')} index={sections} />)
    expect(page.querySelectorAll('h1')).toHaveLength(1)
    const form = page.querySelector('form')!
    expect(form.getAttribute('action')).toBe('/buscar')
    expect(form.getAttribute('role')).toBe('search')
    const input = form.querySelector<HTMLInputElement>('input[name="q"]')!
    expect(input.getAttribute('value')).toBe('ocre')
    expect(page.querySelector(`label[for="${input.id}"]`)).not.toBeNull()
    expect(form.querySelector('button[type="submit"]')).not.toBeNull()
  })

  it('los resultados en sus grupos, con lo que encaja marcado', () => {
    const page = render(<SearchPage view={searchPageView(index, 'ocre')} index={sections} />)
    const headings = [...page.querySelectorAll('h2')].map((h) => h.textContent)
    expect(headings).toEqual(['Misiones', 'Logros', 'Dofus'])
    const hrefs = [...page.querySelectorAll('section a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/el-ocre-perdido', '/almas-del-ocre', '/dofus-ocre'])
    expect(page.querySelector('mark.hit')?.textContent).toBe('ocre')
    expect(page.querySelector('[role="status"]')?.textContent).toMatch(/1 misión/)
  })

  it('sin nada que enseñar, lo dice y ofrece los índices', () => {
    for (const [query, status] of [
      ['', 'Escribe el nombre de lo que buscas y pulsa «Buscar», o entra por aquí:'],
      ['o', 'Escribe al menos dos letras para buscar, o entra por aquí:'],
      ['zzz', 'Nada con «zzz». Revisa cómo está escrito o entra por aquí:'],
    ] as const) {
      const page = render(<SearchPage view={searchPageView(index, query)} index={sections} />)
      expect(page.querySelector('input[name="q"]')).not.toBeNull()
      expect(page.querySelector('section')).toBeNull()
      expect(page.querySelector('[role="status"]')?.textContent).toBe(status)
      const links = [...page.querySelectorAll('nav a')]
      expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
        ['Dofus', '/guias-dofus'],
      ])
    }
  })

  it('sin índices que ofrecer, no manda a ninguno', () => {
    for (const query of ['', 'o', 'zzz']) {
      const page = render(<SearchPage view={searchPageView(index, query)} index={[]} />)
      expect(page.querySelector('nav')).toBeNull()
      expect(page.querySelector('[role="status"]')?.textContent).toMatch(/[^:]\.$/)
      expect(page.textContent).not.toContain('por aquí')
    }
  })
})

describe('SearchList', () => {
  // En /buscar y en la 404 la lista de la página convive con la del diálogo de la cabecera.
  it('dos listas en la misma página no repiten ids, y cada grupo se llama como su título', () => {
    const { groups } = heroResults(siteEntries(index), 'ocre')
    const list = <SearchList index={[]} groups={groups} query="ocre" door={null} />
    const page = render(
      <>
        {list}
        {list}
      </>,
    )
    const ids = [...page.querySelectorAll('[id]')].map((el) => el.id)
    expect(ids).toHaveLength(groups.length * 2)
    expect(new Set(ids).size).toBe(ids.length)
    for (const section of page.querySelectorAll('section')) {
      expect(section.getAttribute('aria-labelledby')).toBe(section.querySelector('h2')?.id)
    }
  })

  // El diálogo antes de escribir: lo más leído llega con el índice de misiones.
  it('sin texto enseña lo más leído, si ya llegó el índice, y las secciones', () => {
    const entry = (type: 'seccion' | 'mision' | 'dofus', name: string, href: string) => ({
      type,
      name,
      href,
    })
    const menu = [entry('seccion', 'Dofus', '/guias-dofus'), entry('dofus', 'Dofawa', '/dofawa')]
    const quests = [
      entry('mision', 'Otra misión', '/otra-mision'),
      entry('mision', 'Aquí huele a gas', '/aqui-huele-a-gas'),
    ]
    const shown = (quests?: typeof menu) =>
      [
        ...render(
          <SearchList index={menu} quests={quests} groups={[]} query="  " door={null} />,
        ).querySelectorAll('section'),
      ].map((section) => [
        section.querySelector('h2')!.textContent,
        [...section.querySelectorAll('a')].map((a) => a.getAttribute('href')),
      ])
    expect(shown()).toEqual([['Ir a', ['/guias-dofus']]])
    expect(shown(quests)).toEqual([
      ['Lo más leído', ['/aqui-huele-a-gas']],
      ['Ir a', ['/guias-dofus']],
    ])
  })
})
