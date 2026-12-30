import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Una regla de toda la página que mira el atributo `hidden` dentro de :has() hace que Safari la
// calcule otra vez por cada fila que se esconde: una lista de 300 filas se quedaba parada medio
// segundo y una de 1.400, cinco (medido el 30 de diciembre de 2026 en /lista-ocre).

/** Los selectores cuyo :has() cuelga de la página entera y nombra `hidden`. */
const pageWide = (css: string) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/[{};]/)
    .map((part) => part.trim())
    .filter((part) => /\b(html|body)[^\s,]*:has\([^{]*\[hidden\]/.test(part))

describe('esconder filas en Safari', () => {
  it('reconoce la regla que lo congelaba', () => {
    expect(pageWide('body:has(.a > .b:not([hidden])) .c { display: none }')).toHaveLength(1)
    expect(pageWide('.a:has(.b:not([hidden])) { display: none }')).toEqual([])
  })

  it('ninguna hoja mira `hidden` desde la página entera', () => {
    const files = globSync('src/**/*.{css,pcss}')
    expect(files.length).toBeGreaterThan(20)
    const found = files.flatMap((file) =>
      pageWide(readFileSync(file, 'utf8')).map((selector) => `${file}: ${selector}`),
    )
    expect(found).toEqual([])
  })
})
