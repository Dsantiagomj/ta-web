import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PreviewBar } from '@/app/(frontend)/PreviewBar'
import { previewPagePath } from '@/lib/guides/preview'

describe('la vista previa de un borrador tiene su propia dirección', () => {
  it('/vista-previa/<slug> es la página', () => {
    expect(previewPagePath('seis-pies-bajo-tierra')).toBe('/vista-previa/seis-pies-bajo-tierra')
  })
})

// El aviso lo pinta el servidor en /vista-previa/<slug>, la única página que lo lleva: en el
// layout era una isla con usePathname que todas las páginas públicas cargaban (y pasaban de los
// 150 KB de JavaScript) para no enseñar nada.
describe('PreviewBar', () => {
  it('avisa y sale a la página pública del mismo slug con un botón fantasma', () => {
    const html = renderToStaticMarkup(<PreviewBar slug="seis-pies-bajo-tierra" />)
    expect(html).toContain('aria-label="Vista previa"')
    expect(html).toContain('Vista previa del borrador. Los visitantes ven la versión publicada.')
    expect(html).toContain('method="get"')
    expect(html).toContain('action="/seis-pies-bajo-tierra"')
    expect(html).toContain('data-variant="ghost"')
    expect(html).toContain('Salir de la vista previa')
  })

  it('no es una isla: ni el layout ni ninguna página pública cargan su código', () => {
    const source = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
    expect(source('src/app/(frontend)/PreviewBar.tsx')).not.toContain("'use client'")
    expect(source('src/app/(frontend)/layout.tsx')).not.toContain('PreviewBar')
    expect(source('src/app/(frontend)/vista-previa/[slug]/page.tsx')).toContain('<PreviewBar')
  })
})
