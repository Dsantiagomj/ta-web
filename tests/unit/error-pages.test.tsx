// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import FrontendError from '@/app/(frontend)/error'
import GlobalError from '@/app/global-error'
import { OFFLINE_KEY, type OfflineDevice, writeDevice } from '@/lib/offline/device'

// Las páginas de error (DESIGN.md, Layout): como la 404, el título de página en Rowdies, una
// frase y los botones; nunca la página en blanco de Next.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const error = Object.assign(new Error('fallo'), { digest: 'abc' })
const reset = () => {}

describe('error.tsx del sitio', () => {
  const markup = renderToStaticMarkup(<FrontendError error={error} reset={reset} />)

  it('lleva al lado la escena del Mensajero gripado, solo decoración', () => {
    expect(markup).toMatch(/<div class="side__scene" aria-hidden="true">.*Bzzt… ¡Cruiiic!/)
    // Las imágenes las pone la hoja: este código lo carga cada página.
    expect(markup).not.toContain('<img')
  })

  it('lleva el título de página, la frase y no enseña el error', () => {
    expect(markup).toMatch(/<h1[^>]*class="side__t"[^>]*>Algo ha fallado<\/h1>/)
    expect(markup).toContain('La página no se ha podido cargar.')
    expect(markup).not.toContain('fallo')
  })

  it('reintenta con el botón principal y vuelve a la portada con el secundario', () => {
    expect(markup).toMatch(/<button[^>]*data-variant="primary"[^>]*>Volver a intentarlo<\/button>/)
    expect(markup).toMatch(
      /<a data-variant="secondary"[^>]*href="\/"[^>]*>Volver a la portada<\/a>/,
    )
  })
})

// SA-22: el lector de pantalla anuncia el error (el foco va al título) y, sin conexión, la
// vista lo dice y lleva a las guías guardadas, que el service worker sirve sin red.
describe('error.tsx en el navegador', () => {
  let host: HTMLElement
  let root: Root
  const onLine = vi.spyOn(navigator, 'onLine', 'get')

  beforeEach(() => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    onLine.mockReturnValue(true)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    localStorage.clear()
  })

  const mount = () => act(() => root.render(<FrontendError error={error} reset={reset} />))

  it('pone el foco en el título al montarse, sin que el título entre en el orden del tabulador', () => {
    mount()
    const title = host.querySelector('h1')
    expect(title?.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(title)
  })

  it('con conexión enseña la frase de siempre y no enlaza las guías guardadas', () => {
    mount()
    expect(host.textContent).toContain('La página no se ha podido cargar.')
    expect(host.querySelector('a[href="/guardadas"]')).toBeNull()
  })

  const offlineGuides = (guides: OfflineDevice['guides']) =>
    writeDevice(localStorage, { on: true, guides })
  const COPY = { slug: 'la-guia', title: 'La guía', at: 1, assets: [] }

  it('sin conexión y con guías guardadas aquí, lo dice y las enlaza', () => {
    onLine.mockReturnValue(false)
    offlineGuides({ 7: COPY })
    mount()
    expect(host.textContent).toContain('tus guías guardadas se pueden leer sin conexión')
    expect(host.querySelector('h1')?.textContent).toBe('Sin conexión')
    expect(host.textContent).toContain('No hay conexión a internet.')
    expect(host.textContent).not.toContain('La página no se ha podido cargar.')
    expect(host.querySelector('a[href="/guardadas"]')?.textContent).toBe('Ver mis guías guardadas')
    expect(document.activeElement).toBe(host.querySelector('h1'))
  })

  // La página de guías guardadas, sin ninguna copia aquí, no abre sin conexión: ni se ofrece.
  it.each([
    ['nada guardado', () => {}],
    ['el interruptor encendido y ninguna guía', () => offlineGuides({})],
    ['algo roto', () => localStorage.setItem(OFFLINE_KEY, '{')],
  ])('sin conexión y con %s, no ofrece guías guardadas: solo reintentar', (_, prepare) => {
    onLine.mockReturnValue(false)
    prepare()
    mount()
    expect(host.querySelector('h1')?.textContent).toBe('Sin conexión')
    expect(host.textContent).toContain(
      'No hay conexión a internet. Cuando vuelva, inténtalo de nuevo.',
    )
    expect(host.textContent).not.toContain('guías guardadas')
    expect(host.querySelector('a')).toBeNull()
    expect(host.querySelector('button')?.textContent).toBe('Volver a intentarlo')
  })

  it('cambia el texto cuando la conexión se va o vuelve', () => {
    mount()
    onLine.mockReturnValue(false)
    act(() => window.dispatchEvent(new Event('offline')))
    expect(host.querySelector('h1')?.textContent).toBe('Sin conexión')
    onLine.mockReturnValue(true)
    act(() => window.dispatchEvent(new Event('online')))
    expect(host.querySelector('h1')?.textContent).toBe('Algo ha fallado')
  })
})

// SA-07: si falla el propio layout, Next pinta global-error.tsx en lugar de todo el documento.
// Va en español, con su <html lang="es">, y un botón que recarga la página.
describe('global-error.tsx', () => {
  const markup = renderToStaticMarkup(<GlobalError error={error} reset={reset} />)

  it('es un documento entero en español, sin enseñar el error', () => {
    expect(markup).toMatch(/^<html lang="es"[^>]*>/)
    expect(markup).toContain('<body')
    expect(markup).toContain('<title>Algo ha fallado · Torrente Arcano</title>')
    expect(markup).toMatch(/<h1[^>]*>Algo ha fallado<\/h1>/)
    expect(markup).toContain('La página no se ha podido cargar.')
    expect(markup).not.toContain('fallo')
  })

  it('recarga la página con su botón', () => {
    const host = document.createElement('div')
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ reload } as unknown as Location)
    const root = createRoot(host)
    // React no deja montar <html> dentro de un div: basta con el botón del cuerpo.
    act(() => root.render(<GlobalError error={error} reset={reset} />))
    const button = [...host.querySelectorAll('button')].find(
      (b) => b.textContent === 'Volver a cargar',
    )
    expect(button).toBeDefined()
    act(() => button?.click())
    expect(reload).toHaveBeenCalledOnce()
    act(() => root.unmount())
    vi.restoreAllMocks()
  })
})
