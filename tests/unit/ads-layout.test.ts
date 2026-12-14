import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

// El anuncio fijo de AdSense va pegado abajo, por encima de todo lo que no está en la capa
// superior (diálogos modales, popovers). Lo fijo abajo de la página suma su alto, que el script
// de anuncios deja en --ads-bottom (src/lib/ads/ads.ts), para quedar por encima.

// Los valores de `property` en las reglas que son exactamente `selector`, sin comentarios.
function declarations(file: string, selector: string, property: string): string[] {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const blocks = [...css.matchAll(new RegExp(`(?:^|[\\n}])\\s*${escaped}\\s*\\{([^}]*)\\}`, 'g'))]
  return blocks.flatMap((block) =>
    [...block[1].matchAll(new RegExp(`(?:^|[;\\s])${property}\\s*:\\s*([^;]+);`, 'g'))].map(
      (match) => match[1].trim(),
    ),
  )
}

describe('lo fijo abajo de la página sube por encima del anuncio fijo', () => {
  it.each([
    ['src/components/site/site.css', '.kofi-fab', 'margin-bottom'],
    ['src/components/game/game.css', '.toast', 'bottom'],
    ['src/components/checklist/checklist.css', '.ck-toast', 'bottom'],
    // El final de la página: sin este hueco, el anuncio tapa las últimas líneas del pie.
    ['src/styles/globals.css', 'body', 'padding-bottom'],
  ])('%s %s', (file, selector, property) => {
    const values = declarations(file, selector, property)
    expect(values, `${selector} { ${property} } en ${file}`).not.toEqual([])
    for (const value of values) expect(value).toContain('var(--ads-bottom, 0px)')
  })
})
