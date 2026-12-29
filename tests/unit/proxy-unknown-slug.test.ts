import { readdirSync } from 'node:fs'

import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  answerLookup,
  classifyPath,
  indexLookup,
  linkRedirects,
  lookupToken,
} from '@/lib/redirects/known-slugs'
import { resolveSiteLink } from '@/lib/site/site-links'
import { proxy } from '@/proxy'

// Una dirección de primer nivel que no es de ninguna página no puede pasar por la ruta
// /[slug], que es ISR: Next guarda cada respuesta, también el 404, y los buscadores y los
// bots se inventan miles de direcciones. El proxy le pregunta a /slug-conocido (en caché y
// caducada por las mismas etiquetas que las páginas) y manda las desconocidas a
// /_not-found, la 404 del sitio (src/app/global-not-found.tsx), sin guardar.

const request = (path: string) => new NextRequest(`http://localhost:3000${path}`)
const rewriteOf = (response: Response) => response.headers.get('x-middleware-rewrite')

function answer(known: boolean | 'error', to?: string) {
  const fetcher = vi.fn(async () => {
    if (known === 'error') throw new Error('sin respuesta')
    return Response.json({ known, ...(to && { to }) })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => vi.unstubAllGlobals())

describe('classifyPath', () => {
  const exists = (path: string) => path === '/img/marca/logo.png'

  it('las rutas propias del sitio pasan sin más', () => {
    for (const path of [
      '/',
      '/checklists',
      '/metalogros',
      '/guias-dofus',
      '/buscar',
      '/sistema',
      '/og',
      '/vista-previa',
      '/vista-previa/seis-pies',
      '/api/health',
      '/admin/collections/pages',
      '/_next/static/chunks/a.js',
      '/robots.txt',
      '/ads.txt',
      '/sitemap.xml',
      '/icon1-4usi79.png',
      '/apple-icon-4usi79.png',
      '/slug-conocido',
      '/seis-pies/',
    ]) {
      expect(classifyPath(path, exists), path).toEqual({ kind: 'pass' })
    }
  })

  it('las rutas de las cuentas de miembros pasan, con sus subdirecciones, sin preguntar', () => {
    for (const path of [
      '/entrar',
      '/cuenta',
      '/cuenta/perfil',
      '/cuenta/personaje',
      '/premium',
      '/compacto/seis-pies',
      '/entrar/',
      '/guardadas',
      '/sin-conexion',
      '/planificador',
      '/tablero',
      '/intercambios',
      '/novedades',
      '/almanax',
      '/juegos',
      '/juegos/mapa',
      '/juegos/monstruo',
      '/grupo/k7Q2mPx9Lw3tRb8z',
    ]) {
      expect(classifyPath(path, exists), path).toEqual({ kind: 'pass' })
    }
  })

  // Una página nueva bajo una ruta propia tiene que apuntarse en classifyPath: sin eso, el proxy
  // la mandaría a la 404.
  it('cada página y ruta de src/app pasa o se pregunta, nunca se da por inexistente', () => {
    const root = 'src/app'
    // Los parámetros que solo admiten ciertos valores: con otro, la página es una 404.
    const sample: Record<string, string> = { '[n]': '1', '[juego]': 'mapa' }
    const routes = (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /(^|\/)(page\.tsx|route\.tsx?)$/.test(file))
      .map((file) => {
        const segments = file
          .split('/')
          .slice(0, -1)
          .filter((segment) => !/^\(.*\)$/.test(segment) && !segment.startsWith('[[...'))
          .map((segment) => sample[segment] ?? segment.replace(/^\[(\.\.\.)?.*\]$/, 'uno'))
        return `/${segments.join('/')}`
      })
    expect(routes).toContain('/cuenta/personaje')
    expect(routes).toContain('/uno/paso/1')
    expect(routes).toContain('/juegos/mapa')
    const lost = routes.filter((path) => classifyPath(path, () => false).kind === 'missing')
    expect(lost).toEqual([])
  })

  it('un slug que solo se parece a una ruta de miembros sigue preguntándose', () => {
    expect(classifyPath('/entrar-al-templo', exists)).toEqual({
      kind: 'lookup',
      slug: 'entrar-al-templo',
    })
  })

  it('un archivo de public/ pasa si existe, y si no es un 404 de los de no guardar', () => {
    expect(classifyPath('/img/marca/logo.png', exists)).toEqual({ kind: 'pass' })
    expect(classifyPath('/img/marca/otro.png', exists)).toEqual({ kind: 'missing' })
    expect(classifyPath('/img/../package.json', () => true)).toEqual({ kind: 'missing' })
  })

  it('un slug, o la tarjeta de un slug, hay que preguntar si existe', () => {
    expect(classifyPath('/seis-pies-bajo-tierra', exists)).toEqual({
      kind: 'lookup',
      slug: 'seis-pies-bajo-tierra',
    })
    expect(classifyPath('/seis-pies-bajo-tierra/og', exists)).toEqual({
      kind: 'lookup',
      slug: 'seis-pies-bajo-tierra',
    })
  })

  it('la página de un paso de checklist pregunta por el slug de la checklist', () => {
    expect(classifyPath('/checklist-nebuloso/paso/12', exists)).toEqual({
      kind: 'lookup',
      slug: 'checklist-nebuloso',
    })
  })

  it('la de sus objetos, también', () => {
    expect(classifyPath('/checklist-nebuloso/objetos', exists)).toEqual({
      kind: 'lookup',
      slug: 'checklist-nebuloso',
    })
  })

  it('todo lo demás es un 404 sin guardar: lo que piden los escáneres', () => {
    for (const path of [
      '/checklist-nebuloso/paso',
      '/checklist-nebuloso/paso/x',
      '/checklist-nebuloso/paso/012',
      '/checklist-nebuloso/paso/12345',
      '/checklist-nebuloso/paso/1/2',
      '/checklists/paso/1',
      '/checklist-nebuloso/objetos/1',
      '/checklists/objetos',
      '/zz.php',
      '/f1234.php',
      '/.env',
      '/WP-Login',
      '/Mix1',
      '/a_b',
      '/a/b/c',
      '/deep1/x123',
      '/checklists/zz1',
      '/metalogros/x',
      '/guias-dofus/y/z',
      '/sin-conexion/x',
      // Las rutas propias, más allá de sus páginas: la portada ([[...inicio]]) se quedaba con
      // ellas y guardaba un 404 por cada dirección inventada.
      '/premium/x',
      '/novedades/x',
      '/almanax/x',
      '/juegos/x',
      '/juegos/mapa/x',
      '/cuenta/x',
      '/cuenta/personaje/x',
      '/entrar/x',
      '/buscar/x',
      '/guardadas/x',
      '/planificador/x',
      '/sistema/x',
      '/og/x',
      '/grupo',
      '/grupo/codigo/x',
      '/compacto',
      '/compacto/seis-pies/x',
      '/vista-previa/seis-pies/x',
      '/_not-found',
      '/seis-pies/ogx',
      '/seis-pies/og/x',
      '/slug-conocido/x',
      '/vista-previa-x/y',
    ]) {
      expect(classifyPath(path, exists), path).toEqual({ kind: 'missing' })
    }
  })
})

describe('lookupToken', () => {
  it('sale del secreto de Payload: el proxy y la ruta lo calculan igual, y nadie de fuera', () => {
    const token = lookupToken({ PAYLOAD_SECRET: 'uno' })
    expect(token).toBe(lookupToken({ PAYLOAD_SECRET: 'uno' }))
    expect(token).not.toBe(lookupToken({ PAYLOAD_SECRET: 'otro' }))
    expect(token).not.toContain('uno')
    expect(token).toMatch(/^[0-9a-f]{32}$/)
  })
})

describe('proxy y las direcciones desconocidas', () => {
  it('una desconocida se manda a la 404 del sitio', async () => {
    const fetcher = answer(false)
    const response = await proxy(request('/zz-azar-1'))

    expect(rewriteOf(response)).toBe('http://localhost:3000/_not-found')
    expect(fetcher).toHaveBeenCalledWith(
      'http://127.0.0.1:3000/slug-conocido?slug=zz-azar-1',
      expect.objectContaining({ headers: { 'x-slug-lookup': lookupToken(process.env) } }),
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

  it('lo que no puede ser una página va a la 404 sin preguntar nada', async () => {
    const fetcher = answer(true)
    for (const path of ['/zz.php', '/WP-Login', '/a/b/c', '/checklists/zz1']) {
      expect(rewriteOf(await proxy(request(path))), path).toBe('http://localhost:3000/_not-found')
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('las rutas propias no preguntan nada ni se mandan a ningún sitio', async () => {
    const fetcher = answer(false)
    for (const path of ['/', '/buscar?q=a', '/api/health', '/admin', '/checklists', '/ads.txt']) {
      expect(rewriteOf(await proxy(request(path))), path).toBeNull()
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('la tarjeta de una página que no existe también va a la 404', async () => {
    answer(false)
    expect(rewriteOf(await proxy(request('/zz-azar-3/og')))).toBe(
      'http://localhost:3000/_not-found',
    )
  })

  it('una URL antigua de Squarespace se resuelve antes, sin preguntar', async () => {
    const fetcher = answer(false)
    expect((await proxy(request('/home'))).status).toBe(301)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

// Una dirección cambiada la responde el proxy con un único 308: si la respondiera la página
// ISR de /[slug] (permanentRedirect), la primera visita, la que Next genera en ese momento,
// mandaría la cabecera Location dos veces y fetch (undici) las junta en «/a, /a» y da 404.
describe('proxy y las direcciones cambiadas', () => {
  it('responde 308 con una sola cabecera Location, sin pasar por la página', async () => {
    answer(true, 'el-extrano-ermitano')
    const response = await proxy(request('/el-extrao-ermitao'))

    expect(response.status).toBe(308)
    expect(response.headers.get('location')).toBe('http://localhost:3000/el-extrano-ermitano')
    // Una sola línea Location: Headers las junta con «, » si hubiera dos.
    expect([...response.headers].filter(([name]) => name === 'location')).toHaveLength(1)
  })

  it('la tarjeta de una dirección cambiada no se redirige: la sirve su ruta', async () => {
    answer(true, 'el-extrano-ermitano')
    const response = await proxy(request('/el-extrao-ermitao/og'))
    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })

  it('una dirección conocida sin destino sigue a su página', async () => {
    answer(true)
    const response = await proxy(request('/seis-pies-bajo-tierra'))
    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })
})

describe('answerLookup', () => {
  const data = {
    pages: ['seis-pies-bajo-tierra', 'el-extrano-ermitano'],
    redirects: [
      ['el-extrao-ermitao', 'el-extrano-ermitano'],
      ['viejo', 'medio'],
      ['medio', 'seis-pies-bajo-tierra'],
    ] as [string, string][],
  }

  it('una página publicada es conocida y no redirige', () => {
    expect(answerLookup(indexLookup(data), 'seis-pies-bajo-tierra')).toEqual({ known: true })
  })

  it('una dirección cambiada lleva a su destino final, siguiendo la cadena', () => {
    expect(answerLookup(indexLookup(data), 'el-extrao-ermitao')).toEqual({
      known: true,
      to: 'el-extrano-ermitano',
    })
    expect(answerLookup(indexLookup(data), 'viejo')).toEqual({
      known: true,
      to: 'seis-pies-bajo-tierra',
    })
  })

  it('una página que publica una dirección vieja gana a su fila', () => {
    const both = { ...data, pages: [...data.pages, 'viejo'] }
    expect(answerLookup(indexLookup(both), 'viejo')).toEqual({ known: true })
  })

  it('lo que no está en ninguna parte es desconocido', () => {
    expect(answerLookup(indexLookup(data), 'zz-azar')).toEqual({ known: false })
  })

  it('una cadena que da la vuelta no redirige, pero la dirección sigue siendo conocida', () => {
    const loop = {
      pages: [],
      redirects: [
        ['a', 'b'],
        ['b', 'a'],
      ] as [string, string][],
    }
    expect(answerLookup(indexLookup(loop), 'a')).toEqual({ known: true })
  })
})

describe('linkRedirects: los enlaces siguen las direcciones cambiadas como el proxy', () => {
  const lookup = {
    pages: ['real', 'otra', 'nueva'],
    redirects: [
      ['real', 'otra'],
      ['vieja', 'nueva'],
    ] as [string, string][],
  }
  const live = (slug: string) => lookup.pages.includes(slug) || slug === 'vieja'

  it('una página que existe gana a una fila vieja con su dirección', () => {
    expect(linkRedirects(lookup)('real')).toBeUndefined()
    expect(resolveSiteLink('/real', live, linkRedirects(lookup))).toBe('/real')
  })

  it('una dirección cambiada lleva a la nueva', () => {
    expect(linkRedirects(lookup)('vieja')).toBe('nueva')
    expect(resolveSiteLink('/vieja#paso', live, linkRedirects(lookup))).toBe('/nueva#paso')
  })
})
