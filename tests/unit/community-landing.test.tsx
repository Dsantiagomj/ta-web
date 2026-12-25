// @vitest-environment happy-dom
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BoardLanding, TradesLanding } from '@/components/community/Landing'
import { sampleFunction } from '@/components/community/sample-script'

// Lo que ve quien no tiene cuenta en /tablero y en /intercambios (DESIGN.md, Community landings): qué es
// cada página, con un ejemplo inventado y sin nada de nadie.

const DIR = path.resolve('src/components/community')
const PAGES = [
  { name: 'el tablero', Landing: BoardLanding, rows: ['Rey Nidas', 'Kodámade'] },
  { name: 'los intercambios', Landing: TradesLanding, rows: ['Un sram', 'Una aniripsa'] },
] as const

let box: HTMLElement
const scroll = vi.fn()
const all = (selector: string) => [...box.querySelectorAll<HTMLElement>(selector)]
const shown = () => all('[data-sample]').filter((one) => !one.hidden)
const row = (name: string) => all('.tb-ad__t').find((one) => one.textContent === name)!

beforeEach(() => {
  scroll.mockReset()
  Element.prototype.scrollIntoView = scroll
  box = document.body.appendChild(document.createElement('div'))
})
afterEach(() => box.remove())

describe.each(PAGES)('sin cuenta, $name', ({ Landing, rows }) => {
  // Como llega del servidor: la página pintada y su script, que se busca a sí mismo en el HTML.
  beforeEach(() => {
    box.innerHTML = renderToStaticMarkup(<Landing other gift={false} />)
    const script = box.querySelector('.cm-win script')!
    expect(script.textContent).toContain(sampleFunction)
    ;(new Function(`return ${sampleFunction}`)() as (panes: Element) => void)(
      script.previousElementSibling!,
    )
  })

  it('la cabecera la marca como Comunidad', () => {
    expect(box.querySelector('main')!.dataset.section).toBe('comunidad')
  })

  it('avisa de que es un ejemplo y enseña abierto el primero', () => {
    const sample = box.querySelector('section[aria-label^="Ejemplo"]')!
    expect(sample.querySelector('.cm-tag b')?.textContent).toBe('Ejemplo')
    expect(sample.querySelector('.cm-tag')?.textContent).toContain('son inventados')
    expect(row(rows[0]).getAttribute('aria-current')).toBe('true')
    expect(shown()).toHaveLength(1)
  })

  it('al tocar otro se ve solo el suyo, con el foco en su título', () => {
    const [before] = shown()
    row(rows[1]).click()
    expect(row(rows[1]).getAttribute('aria-current')).toBe('true')
    expect(row(rows[0]).hasAttribute('aria-current')).toBe(false)
    expect(all('.tb-ad[data-open]')).toHaveLength(1)
    expect(shown()).toHaveLength(1)
    expect(shown()[0]).not.toBe(before)
    expect(document.activeElement).toBe(shown()[0]!.querySelector('h3'))
    expect(scroll).toHaveBeenCalledOnce()
  })

  it('cada imagen es un archivo de la web: nada se pide fuera', () => {
    const sources = all('img').map((img) => img.getAttribute('src')!)
    expect(sources.length).toBeGreaterThan(5)
    for (const src of sources) expect(existsSync(path.join('public', src)), src).toBe(true)
  })
})

describe('las páginas sin cuenta', () => {
  it('con el regalo de Navidad abierto dicen que una cuenta nueva trae Premium; sin él, no', () => {
    const text = 'todas las cuentas tienen Premium hasta el 31 de diciembre'
    for (const { Landing } of PAGES) {
      expect(renderToStaticMarkup(<Landing other gift />)).toContain(text)
      expect(renderToStaticMarkup(<Landing other gift={false} />)).not.toContain('diciembre')
    }
  })

  it('no leen nada: ni la base, ni la cuenta, ni las rutas de los miembros', () => {
    const files = readdirSync(DIR).filter((name) => /\.tsx?$/.test(name))
    expect(files.length).toBeGreaterThan(3)
    for (const file of files) {
      const code = readFileSync(path.join(DIR, file), 'utf8')
      expect(code, file).not.toMatch(/\bfetch\(|\/api\/|payload|\/lib\/(?!members\/gift)/)
    }
  })
})
