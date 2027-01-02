// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SitePageView } from '@/app/(frontend)/[slug]/SitePageView'
import { legalTabs } from '@/components/site/legal/legal-tabs'
import { tocFunction } from '@/components/site/legal/toc-script'
import type { PageNavItem, SitePageDoc } from '@/lib/pages/page'

// Los textos legales: las pestañas entre ellos y «En esta página».

vi.mock('@/components/game/PageEnhancements', () => ({ PageEnhancements: () => null }))

const open = (slug: string): PageNavItem => ({ name: slug, slug, href: `/${slug}` })
const ALL = ['politica-de-privacidad', 'terminos', 'politica-de-cookies', 'aviso-legal'].map(open)

const heading = (text: string) => ({
  type: 'heading',
  tag: 'h2',
  version: 1,
  children: [{ type: 'text', text, version: 1 }],
})
const doc = (slug: string, titles: string[]): SitePageDoc => ({
  title: 'Una página',
  slug,
  state: 'published',
  body: [
    { blockType: 'richText', content: { root: { type: 'root', children: titles.map(heading) } } },
  ] as unknown as SitePageDoc['body'],
})
const SECTIONS = ['1. Quién responde', '2. Qué datos tratamos', '3. Tus derechos']

const show = (page: SitePageDoc, pages: PageNavItem[] = ALL) => {
  document.body.innerHTML = renderToStaticMarkup(
    <SitePageView page={page} pages={pages} preview={false} />,
  )
}
const nav = (label: string) => document.querySelector(`nav[aria-label="${label}"]`)
const texts = (root: ParentNode | null) =>
  [...(root?.querySelectorAll('a') ?? [])].map((a) => a.textContent)

describe('legalTabs', () => {
  it('van en el orden del pie, con su nombre corto, y dicen cuál está abierta', () => {
    expect(legalTabs(ALL, 'terminos')).toEqual([
      { name: 'Aviso legal', href: '/aviso-legal', current: false },
      { name: 'Términos de uso', href: '/terminos', current: true },
      { name: 'Cookies', href: '/politica-de-cookies', current: false },
      { name: 'Privacidad', href: '/politica-de-privacidad', current: false },
    ])
  })

  it('sin las que no se abren aquí, pero con la abierta aunque no esté publicada', () => {
    const pages: PageNavItem[] = [
      { name: 'Aviso legal', slug: 'aviso-legal', href: 'https://x.test/aviso', legacy: true },
      { name: 'Términos', slug: 'terminos' },
      open('politica-de-cookies'),
    ]
    expect(legalTabs(pages, 'politica-de-privacidad').map(({ name }) => name)).toEqual([
      'Cookies',
      'Privacidad',
    ])
  })
})

describe('un texto legal', () => {
  it('cambia las migas por las pestañas y las deja en el JSON-LD', () => {
    show(doc('politica-de-cookies', SECTIONS))
    const tabs = nav('Páginas legales')
    expect(texts(tabs)).toEqual(['Aviso legal', 'Términos de uso', 'Cookies', 'Privacidad'])
    expect(tabs!.querySelector('[aria-current="page"]')?.textContent).toBe('Cookies')
    expect(nav('Ruta de navegación')).toBeNull()
    expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain(
      'BreadcrumbList',
    )
  })

  it('«En esta página» enlaza cada apartado a su título, plegado y al lado', () => {
    show(doc('politica-de-cookies', SECTIONS))
    for (const index of [document.querySelector('details'), document.querySelector('.lg-toc')]) {
      expect(index?.textContent).toContain('En esta página')
      expect(texts(index)).toEqual(['Quién responde', 'Qué datos tratamos', 'Tus derechos'])
      for (const link of index!.querySelectorAll('a')) {
        const title = document.getElementById(link.getAttribute('href')!.slice(1))
        expect(title?.tagName).toBe('H2')
        expect(title?.textContent).toContain(link.textContent)
      }
    }
  })

  it('con pocos apartados no hay índice y, sola, lleva sus migas', () => {
    show(doc('politica-de-cookies', SECTIONS.slice(0, 2)), [open('politica-de-cookies')])
    expect(document.body.textContent).not.toContain('En esta página')
    expect(nav('Páginas legales')).toBeNull()
    expect(nav('Ruta de navegación')).not.toBeNull()
  })

  it('las demás páginas sueltas siguen igual, sin pestañas, índice ni anclas', () => {
    show(doc('emotes-global', SECTIONS))
    expect(nav('Páginas legales')).toBeNull()
    expect(nav('Ruta de navegación')).not.toBeNull()
    expect(document.body.textContent).not.toContain('En esta página')
    expect(document.querySelector('h2')!.hasAttribute('id')).toBe(false)
  })
})

describe('el apartado que se lee', () => {
  // La función del script, de verdad: la misma cadena que lleva la página.
  const run = new Function(`return (${tocFunction})`)() as (nav: Element | null) => void
  const tops: Record<string, number> = {}
  const marked = () =>
    [...document.querySelectorAll('.lg-toc [aria-current]')].map((a) => a.textContent)
  const scrollTo = (...next: number[]) => {
    ;[...document.querySelectorAll('h2')].forEach((title, i) => (tops[title.id] = next[i]!))
    dispatchEvent(new Event('scroll'))
  }

  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (next: () => void) => next())
    show(doc('terminos', SECTIONS))
    for (const title of document.querySelectorAll('h2')) {
      tops[title.id] = 1000
      title.getBoundingClientRect = () => ({ top: tops[title.id] }) as DOMRect
    }
    run(document.querySelector('.lg-toc'))
  })

  it('es el último título que ya pasó por arriba; antes de todos, el primero', () => {
    expect(marked()).toEqual(['Quién responde'])
    scrollTo(-900, 100, 600)
    expect(marked()).toEqual(['Qué datos tratamos'])
    scrollTo(-1900, -900, -200)
    expect(marked()).toEqual(['Tus derechos'])
    scrollTo(300, 900, 1500)
    expect(marked()).toEqual(['Quién responde'])
  })

  it('sin índice no falla', () => {
    expect(() => run(null)).not.toThrow()
  })
})
