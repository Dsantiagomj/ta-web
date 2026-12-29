import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { contrastRatio } from '@/lib/checklists/poster-ink'
import { readPalette } from '@/lib/theme/palette'

// El relleno de los avisos (DESIGN.md, Components: Callout): su color entero, con la tinta que se
// lee encima. El dorado de «¡Importante!» es el mismo en los dos modos: el de los textos del modo
// claro, más oscuro para leerse sobre blanco, daba un marrón turbio como relleno.

const theme = readFileSync('src/styles/theme.css', 'utf8')
const ui = readFileSync('src/components/ui/ui.css', 'utf8')
const globals = readFileSync('src/styles/globals.css', 'utf8')
const palette = readPalette(theme)

function status(mode: 'dark' | 'light') {
  const block = new RegExp(`\\[data-mode='${mode}'\\]\\s*\\{([^}]*--t-warning[^}]*)\\}`).exec(theme)
  const values: Record<string, string> = {}
  for (const [, name, value] of block![1].matchAll(/--t-([\w-]+):\s*(#[0-9a-f]{6});/gi)) {
    values[name] = value
  }
  return values
}

const block = (css: string, selector: string) => {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

/** El valor de un token de un aviso: el suyo o, si no lo cambia, el del aviso base. */
function token(variant: string, name: string) {
  const own = variant === 'info' ? '' : block(ui, `.callout[data-variant='${variant}']`)
  const read = (css: string) => new RegExp(`--callout-${name}:\\s*([^;]+);`).exec(css)?.[1]
  return read(own) ?? read(block(ui, '.callout'))!
}

describe('el relleno de los avisos', () => {
  for (const [key, values] of Object.entries(palette)) {
    const colors: Record<string, string> = {
      ...values,
      ...status(key.endsWith('-dark') ? 'dark' : 'light'),
    }
    const solve = (value: string) =>
      value.startsWith('#') ? value : colors[/^var\(--color-([\w-]+)\)$/.exec(value)![1]]
    for (const variant of ['warning', 'stop', 'info']) {
      it(`${key}: el texto de «${variant}» pasa 4,5:1 sobre su color`, () => {
        const [fill, ink] = [solve(token(variant, 'fill')), solve(token(variant, 'ink'))]
        expect(contrastRatio(ink, fill), `${ink} sobre ${fill}`).toBeGreaterThanOrEqual(4.5)
      })
    }
  }

  it('«¡Importante!» es el mismo dorado en los dos modos', () => {
    expect(token('warning', 'fill')).toBe(status('dark').warning)
  })

  // El navegador no imprime los fondos: un texto claro sobre su color saldría en blanco.
  it('en el papel va con la tinta de la página y su línea, sin relleno', () => {
    const print = globals.slice(globals.indexOf('@media print'))
    const rule = block(print, ':root .callout[data-variant]')
    expect(rule).toMatch(/--callout-ink: var\(--color-ink\);/)
    expect(rule).toMatch(/border-color: currentcolor;/)
  })
})
