import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreviewBar } from '@/app/(frontend)/PreviewBar'
import { previewPagePath, previewSlug } from '@/lib/guides/preview'

const pathname = vi.hoisted(() => ({ value: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }))

describe('la vista previa de un borrador tiene su propia dirección', () => {
  it('/vista-previa/<slug> es la página; el slug sale de la dirección', () => {
    expect(previewPagePath('seis-pies-bajo-tierra')).toBe('/vista-previa/seis-pies-bajo-tierra')
    expect(previewSlug('/vista-previa/seis-pies-bajo-tierra')).toBe('seis-pies-bajo-tierra')
  })

  it('las demás direcciones no son vista previa', () => {
    for (const path of [
      '/',
      '/seis-pies-bajo-tierra',
      '/vista-previa',
      '/vista-previa/a/b',
      null,
    ]) {
      expect(previewSlug(path), String(path)).toBeNull()
    }
  })
})

describe('PreviewBar', () => {
  beforeEach(() => {
    pathname.value = '/'
  })

  it('en una página pública no pinta nada', () => {
    pathname.value = '/seis-pies-bajo-tierra'
    expect(renderToStaticMarkup(<PreviewBar />)).toBe('')
  })

  it('en la vista previa avisa y sale a la página pública del mismo slug con un botón fantasma', () => {
    pathname.value = '/vista-previa/seis-pies-bajo-tierra'
    const html = renderToStaticMarkup(<PreviewBar />)
    expect(html).toContain('aria-label="Vista previa"')
    expect(html).toContain('Vista previa del borrador. Los visitantes ven la versión publicada.')
    expect(html).toContain('method="get"')
    expect(html).toContain('action="/seis-pies-bajo-tierra"')
    expect(html).toContain('data-variant="ghost"')
    expect(html).toContain('Salir de la vista previa')
  })
})
