import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { checklistStepUrl, checklistTotalsUrl } from '@/lib/checklists/step-url'
import { RAW_QUERY_HEADER } from '@/lib/site/raw-query'
import { contentStamp } from '@/lib/checklists/stamp'
import { encodeCursor } from '@/lib/members/page-cursor'
import { proxy } from '@/proxy'

// La CDN guarda una copia por dirección, con todos sus parámetros. Una ruta pública pedida con
// parámetros que no lee va a la dirección que ya está guardada.

const SITE = 'https://www.torrentearcano.com'
const ask = (path: string, init: { method?: string; host?: string; headers?: object } = {}) =>
  proxy(
    new NextRequest(`http://10.0.0.5:8080${path}`, {
      method: init.method ?? 'GET',
      headers: { host: init.host ?? 'www.torrentearcano.com', ...init.headers },
    }),
  )

const cursor = encodeCursor(new Date('2026-12-01'), '0b9f8a52-3c1d-4e7f-9a21-6d5c4b3a2f10')
const stamp = contentStamp('despliegue', { x: 1 })

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE))
afterEach(() => vi.unstubAllEnvs())

describe('proxy y los parámetros de las rutas públicas', () => {
  it.each([
    ['/api/juegos/clasificacion?x=1', '/api/juegos/clasificacion'],
    ['/api/juegos/nombres?x', '/api/juegos/nombres'],
    ['/api/almanax/2027-01?x=1', '/api/almanax/2027-01'],
    ['/api/almanax/anio?x=1', '/api/almanax/anio'],
    ['/api/directo?utm_source=a&b=2', '/api/directo'],
    ['/api/search/guides?q=ocre', '/api/search/guides'],
    ['/api/checklists/poster-progress?x=1', '/api/checklists/poster-progress'],
    ['/api/comentarios?guide=7&x=1', '/api/comentarios?guide=7'],
    ['/api/comentarios?guide=7&guide=8', '/api/comentarios?guide=7'],
    ['/api/comentarios?guide=007', '/api/comentarios'],
    ['/api/comentarios?guide=7&before=nada', '/api/comentarios?guide=7'],
    [`/api/pasos/nebuloso/abc?v=${stamp}&x=1`, `/api/pasos/nebuloso/abc?v=${stamp}`],
    ['/api/pasos/nebuloso/abc?v=otra-cosa', '/api/pasos/nebuloso/abc'],
    ['/api/objetos/nebuloso?vista-previa=0', '/api/objetos/nebuloso'],
    ['/api/juegos/clasificacion?constructor=1', '/api/juegos/clasificacion'],
    ['/api/juegos/clasificaci%6Fn?x=1', '/api/juegos/clasificaci%6Fn'],
    // La misma consulta escrita de otra forma también es otra copia en la CDN.
    ['/api/juegos/clasificacion?&', '/api/juegos/clasificacion'],
    ['/api/juegos/clasificacion?&&', '/api/juegos/clasificacion'],
    ['/api/comentarios?guide=7&', '/api/comentarios?guide=7'],
    ['/api/comentarios?&guide=7', '/api/comentarios?guide=7'],
    ['/api/comentarios?guide=%37', '/api/comentarios?guide=7'],
    ['/api/objetos/nebuloso?&vista%2Dprevia=1', '/api/objetos/nebuloso?vista-previa=1'],
  ])('%s va a %s', async (asked, target) => {
    const response = await ask(asked)
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${SITE}${target}`)
    // Un parámetro que mañana sí se lea no puede quedarse en la caché de nadie como redirección.
    expect(response.headers.get('cache-control')).toContain('no-store')
  })

  it('cuenta la consulta como llegó, no como la vuelve a escribir Next', async () => {
    const raw = (query: string) => ({ headers: { [RAW_QUERY_HEADER]: query } })
    for (const query of ['?&', '?']) {
      const response = await ask('/api/directo', raw(query))
      expect(response.status).toBe(307)
      expect(response.headers.get('location')).toBe(`${SITE}/api/directo`)
    }
    const same = await ask('/api/comentarios?guide=7', raw('?guide=7'))
    expect(same.headers.get('location')).toBeNull()
  })

  it('la dirección de destino ya no se redirige: no hay bucle', async () => {
    for (const path of [
      '/api/juegos/clasificacion?&',
      `/api/comentarios?before=${cursor}&&guide=%37`,
      `/api/pasos/nebuloso/abc?&v=${stamp}&vista%2Dprevia=1`,
    ]) {
      const location = (await ask(path)).headers.get('location')
      expect(location).not.toBeNull()
      const { pathname, search } = new URL(location!)
      expect((await ask(`${pathname}${search}`)).headers.get('location')).toBeNull()
    }
  })

  it('con HEAD, igual', async () => {
    expect((await ask('/api/directo?x=1', { method: 'HEAD' })).status).toBe(307)
  })

  it.each([
    '/api/juegos/clasificacion',
    '/api/directo',
    '/api/comentarios?guide=7',
    `/api/comentarios?guide=7&before=${encodeURIComponent(cursor)}`,
    `/api/comentarios?before=${cursor}&guide=7`,
    checklistStepUrl({ slug: 'nebuloso', stepId: 'a b', stamp }),
    checklistStepUrl({ slug: 'nebuloso', stepId: 'abc', stamp, preview: true }),
    checklistTotalsUrl({ slug: 'nebuloso', stamp }),
    checklistTotalsUrl({ slug: 'nebuloso', stamp, preview: true }),
  ])('lo que pide la web sigue igual: %s', async (asked) => {
    expect((await ask(asked)).headers.get('location')).toBeNull()
  })

  it.each([
    '/api/comentarios/miembro?guide=7&x=1',
    '/api/juegos/clasificacion/miembro?x=1',
    '/api/cuenta/avatar?v=1',
    '/api/tablero?cursor=x',
    '/api/auth/callback/discord?code=x&state=y',
  ])('las demás rutas no se tocan: %s', async (asked) => {
    expect((await ask(asked)).headers.get('location')).toBeNull()
  })

  it('una escritura no se redirige', async () => {
    expect(
      (await ask('/api/comentarios?x=1', { method: 'POST' })).headers.get('location'),
    ).toBeNull()
  })

  it('nunca sale del sitio', async () => {
    for (const path of ['//api/directo?x=1', '/%2Fapi/directo?x=1']) {
      const location = (await ask(path)).headers.get('location')
      expect(location === null || new URL(location).origin === SITE).toBe(true)
    }
  })
})
