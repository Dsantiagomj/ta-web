import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { isSlugCandidate } from '@/lib/redirects/known-slugs'
import { proxy } from '@/proxy'

// Una dirección de primer nivel que no es de ninguna página no puede pasar por la ruta
// /[slug], que es ISR: Next guarda cada respuesta, también el 404, y los buscadores y los
// bots se inventan miles de direcciones. El proxy le pregunta a /slug-conocido (en caché y
// caducada por las mismas etiquetas que las páginas) y manda las desconocidas a /no-existe,
// un 404 que no se guarda.

const request = (path: string) => new NextRequest(`http://localhost:3000${path}`)
const rewriteOf = (response: Response) => response.headers.get('x-middleware-rewrite')

function answer(known: boolean | 'error') {
  const fetcher = vi.fn(async () => {
    if (known === 'error') throw new Error('sin respuesta')
    return Response.json({ known })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => vi.unstubAllGlobals())

describe('isSlugCandidate', () => {
  it('solo una dirección de un segmento con forma de slug y que no es de otra ruta', () => {
    expect(isSlugCandidate('/seis-pies-bajo-tierra')).toBe('seis-pies-bajo-tierra')
    for (const path of [
      '/',
      '/buscar',
      '/og',
      '/vista-previa',
      '/slug-conocido',
      '/no-existe',
      '/api/health',
      '/a/b',
      '/Mal Escrito',
      '/sitemap.xml',
      '/icon1-4usi79.png',
    ]) {
      expect(isSlugCandidate(path), path).toBeNull()
    }
  })
})

describe('proxy y las direcciones desconocidas', () => {
  it('una desconocida se manda a /no-existe', async () => {
    const fetcher = answer(false)
    const response = await proxy(request('/zz-azar-1'))

    expect(rewriteOf(response)).toBe('http://localhost:3000/no-existe')
    expect(fetcher).toHaveBeenCalledWith(
      'http://127.0.0.1:3000/slug-conocido?slug=zz-azar-1',
      expect.anything(),
    )
  })

  it('una conocida sigue a su página', async () => {
    answer(true)
    expect(rewriteOf(await proxy(request('/seis-pies-bajo-tierra')))).toBeNull()
  })

  it('si no hay respuesta, sigue a la página: ella decide', async () => {
    answer('error')
    expect(rewriteOf(await proxy(request('/zz-azar-2')))).toBeNull()
  })

  it('lo que no es una dirección de slug no pregunta nada', async () => {
    const fetcher = answer(false)
    for (const path of ['/', '/buscar?q=a', '/api/health', '/admin', '/a/b']) {
      expect(rewriteOf(await proxy(request(path))), path).toBeNull()
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('una URL antigua de Squarespace se resuelve antes, sin preguntar', async () => {
    const fetcher = answer(false)
    expect((await proxy(request('/home'))).status).toBe(301)
    expect(fetcher).not.toHaveBeenCalled()
  })
})
