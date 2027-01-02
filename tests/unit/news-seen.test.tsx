// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NewsPage } from '@/components/news/NewsPage'
import { newsMarksFunction, newsNoticeFunction } from '@/components/news/seen-script'
import type { NewsDay } from '@/lib/news/news'
import { seeLatestNews } from '@/lib/news/seen'

// Lo nuevo desde la última visita: el punto de la cabecera y lo que señala /novedades. Los dos
// scripts van en línea y como texto (seen-script.ts); aquí se ejecutan igual que en la página.

const KEY = 'ta-web:novedades-vistas'
const html = document.documentElement
const run = (code: string, ...args: unknown[]) =>
  (new Function(`return (${code})`)() as (...args: unknown[]) => void)(...args)
const notice = (latest: string) => run(newsNoticeFunction, latest)
const day = (date: string): NewsDay => ({
  date,
  versions: [],
  items: [],
  small: [{ text: `Lo del ${date}` }],
})
const DAYS = ['2027-01-02', '2026-12-30', '2026-12-29', '2026-11-20'].map(day)

/** /novedades pintada y con su script ejecutado: los días marcados y dónde cae la raya. */
function visit(days = DAYS) {
  document.body.innerHTML = renderToStaticMarkup(<NewsPage days={days} />)
  const main = document.querySelector('main')!
  run(newsMarksFunction, main)
  const seen = [...main.querySelectorAll('.nv-seen')].filter((line) => line.textContent)
  return {
    marked: [...main.querySelectorAll('.nv-new')]
      .filter((mark) => mark.textContent)
      .map((mark) => mark.closest('section')!.id),
    until: seen.map((line) => [line.textContent, line.nextElementSibling!.id]),
  }
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  html.removeAttribute('data-news')
  vi.restoreAllMocks()
})

describe('el punto de la cabecera', () => {
  it('en la primera visita no avisa de nada y apunta hasta dónde está al día', () => {
    notice('2026-12-30')
    expect(html.hasAttribute('data-news')).toBe(false)
    expect(localStorage.getItem(KEY)).toBe('2026-12-30 2026-12-30')
  })

  it('sale con algo publicado después, y se quita al abrir lo último en el menú', () => {
    localStorage.setItem(KEY, '2026-12-28 2026-12-26')
    notice('2026-12-30')
    expect(html.getAttribute('data-news')).toBe('2026-12-30')
    seeLatestNews()
    expect(html.hasAttribute('data-news')).toBe(false)
    // Lo que se vio en la página sigue igual: allí lo nuevo aún se señala.
    expect(localStorage.getItem(KEY)).toBe('2026-12-30 2026-12-26')
    notice('2026-12-30')
    expect(html.hasAttribute('data-news')).toBe(false)
  })

  it('sin nada que ver, abrir el menú no escribe', () => {
    localStorage.setItem(KEY, '2026-12-30 2026-12-26')
    seeLatestNews()
    expect(localStorage.getItem(KEY)).toBe('2026-12-30 2026-12-26')
  })

  it('con el almacenamiento bloqueado no avisa ni falla', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('no', 'SecurityError')
    })
    expect(() => notice('2026-12-30')).not.toThrow()
    expect(html.hasAttribute('data-news')).toBe(false)
  })
})

describe('lo nuevo en /novedades', () => {
  it('señala los días de después de la última visita y hasta dónde llegan', () => {
    localStorage.setItem(KEY, '2027-01-02 2026-12-29')
    html.setAttribute('data-news', '2027-01-02')
    expect(visit()).toEqual({
      marked: ['2027-01-02', '2026-12-30'],
      until: [['Hasta aquí, lo nuevo desde tu última visita', '2026-12-29']],
    })
    // Ya se vio todo: se apaga el punto, y la próxima vez no hay nada nuevo.
    expect(html.hasAttribute('data-news')).toBe(false)
    expect(localStorage.getItem(KEY)).toBe('2027-01-02 2027-01-02')
    expect(visit()).toEqual({ marked: [], until: [] })
  })

  it('en la primera visita no señala nada', () => {
    expect(visit()).toEqual({ marked: [], until: [] })
    expect(localStorage.getItem(KEY)).toBe('2027-01-02 2027-01-02')
  })

  it('tras mucho tiempo fuera, todo es nuevo y no hay raya', () => {
    localStorage.setItem(KEY, '2026-10-01 2026-10-01')
    expect(visit()).toEqual({ marked: DAYS.map(({ date }) => date), until: [] })
  })

  it('un valor roto vale como nada guardado', () => {
    localStorage.setItem(KEY, 'roto')
    expect(visit()).toEqual({ marked: [], until: [] })
  })

  it('el servidor lo pinta vacío: la página es la misma para todos', () => {
    const markup = renderToStaticMarkup(<NewsPage days={DAYS} />)
    expect(markup).not.toContain('>Nuevo<')
    expect(markup.match(/class="nv-new"/g)).toHaveLength(DAYS.length)
  })
})
