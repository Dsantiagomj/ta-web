// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import NotFound from '@/app/(frontend)/not-found'
import { navSection, SECTIONS } from '@/components/site/nav'

// La 404 (SA-18): además de la portada, el formulario de búsqueda, que funciona sin JavaScript,
// y los índices con los nombres de «Navegación».

const loadNavigation = vi.hoisted(() => vi.fn())
vi.mock('@/app/(frontend)/site-data', () => ({ loadNavigation }))

async function render(sections = SECTIONS) {
  loadNavigation.mockResolvedValue({ sections, featured: [] })
  const holder = document.createElement('div')
  holder.innerHTML = renderToStaticMarkup(await NotFound())
  return holder
}

describe('la página 404', () => {
  it('lleva al lado a la aventurera perdida, solo decoración', async () => {
    const scene = (await render()).querySelector('.side__scene')
    expect(scene?.getAttribute('aria-hidden')).toBe('true')
    expect(scene?.textContent).toBe('Las coordenadas que me dieron no eran correctas.')
    expect(scene?.querySelector('img')).toBeNull()
  })

  it('busca en todo el sitio con un formulario que envía ?q= a /buscar', async () => {
    const page = await render()
    const form = page.querySelector('form[role="search"]')
    expect(form?.getAttribute('action')).toBe('/buscar')
    // Sin method: GET, el que lee /buscar.
    expect(form?.hasAttribute('method')).toBe(false)
    const field = form?.querySelector('input[type="search"][name="q"]')
    expect(field?.getAttribute('value') ?? '').toBe('')
    expect(form?.querySelector(`label[for="${field?.id}"]`)?.textContent).not.toBe('')
    expect(form?.querySelector('button[type="submit"]')?.textContent).toBe('Buscar')
  })

  it('enlaza los índices con los nombres del menú y la portada', async () => {
    const page = await render()
    const links = [...page.querySelectorAll('a')].map((a) => [
      a.textContent,
      a.getAttribute('href'),
    ])
    expect(links).toEqual([
      ['Misiones y logros', '/metalogros'],
      ['Dofus', '/guias-dofus'],
      ['Checklists', '/checklists'],
      ['Juegos', '/juegos'],
      ['Almanax', '/almanax'],
      ['Volver a la portada', '/'],
    ])
  })

  // Next la manda con todas las páginas: React precargaría en todas una imagen sin carga diferida.
  it('ninguna de sus imágenes se precarga', async () => {
    const page = await render()
    const images = [...page.querySelectorAll('img')]
    expect(images.length).toBeGreaterThan(0)
    expect(images.filter((img) => img.getAttribute('loading') !== 'lazy')).toEqual([])
  })

  it('sigue a «Navegación»: el orden y los nombres de Torre, sin las que aún no tienen página', async () => {
    const row = { label: 'x', description: '' }
    const page = await render([
      navSection({ ...row, key: 'checklists', title: 'Listas de Torre', soon: false }),
      navSection({ ...row, key: 'clases', title: 'Clases', soon: true }),
      navSection({ ...row, key: 'dofus', title: 'Los Dofus', soon: false }),
    ])
    const names = [...page.querySelectorAll('li')].map((li) => li.textContent)
    expect(names).toEqual(['Listas de Torre', 'Los Dofus'])
  })

  it('sin ninguna sección a la vista no deja una lista vacía', async () => {
    const page = await render([])
    expect(page.querySelector('ul')).toBeNull()
    expect(page.querySelector('form')).not.toBeNull()
  })
})
