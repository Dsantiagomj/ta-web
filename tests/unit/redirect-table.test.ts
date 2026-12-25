import { describe, expect, it, vi } from 'vitest'

import legacyUrls from '@/lib/redirects/legacy-urls.json'
import {
  LEGACY_URLS,
  buildLegacyTable,
  isLegacySource,
  legacyKey,
  loadLegacyTable,
  lookupLegacyUrl,
  type LegacySections,
} from '@/lib/redirects/table'
import { RESERVED_SLUGS } from '@/lib/guides/slug'

// La tabla de URL antiguas de Squarespace (backlog B-03 a B-06 y B-08): un 301 a la página
// que la sustituye o un 410. Un solo archivo de datos, por secciones.

const sections = legacyUrls as LegacySections

describe('buildLegacyTable', () => {
  it('junta los 301 y los 410 de todas las secciones', () => {
    const table = buildLegacyTable({
      a: { description: 'A', moved: { '/viejo': '/nuevo' }, gone: ['/borrado'] },
      b: { description: 'B', moved: { '/otro': '/metalogros#astrub' } },
    })

    expect(table.get('/viejo')).toEqual({ status: 301, to: '/nuevo' })
    expect(table.get('/otro')).toEqual({ status: 301, to: '/metalogros#astrub' })
    expect(table.get('/borrado')).toEqual({ status: 410 })
    expect(table.size).toBe(3)
  })

  it('una sección con permanent: false redirige con 307, no con 301', () => {
    const table = buildLegacyTable({
      a: { description: 'A', permanent: false, moved: { '/viejo': '/nuevo' }, gone: ['/x'] },
    })

    expect(table.get('/viejo')).toEqual({ status: 307, to: '/nuevo' })
    expect(table.get('/x')).toEqual({ status: 410 })
  })

  it('rechaza una URL repetida, aunque esté en otra sección', () => {
    expect(() =>
      buildLegacyTable({
        a: { description: 'A', gone: ['/repetida'] },
        b: { description: 'B', moved: { '/repetida': '/' } },
      }),
    ).toThrow(/\/repetida/)
  })

  it('rechaza una cadena: un destino que es a su vez una URL de la tabla', () => {
    expect(() =>
      buildLegacyTable({
        a: { description: 'A', moved: { '/uno': '/dos', '/dos': '/' } },
      }),
    ).toThrow(/cadena/)
    expect(() =>
      buildLegacyTable({
        a: { description: 'A', moved: { '/uno': '/dos#ancla' }, gone: ['/dos'] },
      }),
    ).toThrow(/cadena/)
  })

  it('rechaza URL que no son un slug plano en minúsculas', () => {
    for (const bad of ['sin-barra', '/Mayusculas', '/con/subruta', '/', '/acento-á']) {
      expect(() => buildLegacyTable({ a: { description: 'A', gone: [bad] } })).toThrow()
    }
  })

  it('rechaza las rutas propias del sitio: nunca tapa el panel, la API ni los índices', () => {
    for (const slug of RESERVED_SLUGS) {
      expect(() => buildLegacyTable({ a: { description: 'A', gone: [`/${slug}`] } })).toThrow()
    }
  })

  it('rechaza destinos fuera del sitio', () => {
    expect(() =>
      buildLegacyTable({ a: { description: 'A', moved: { '/x': 'https://otro.com/' } } }),
    ).toThrow()
    expect(() =>
      buildLegacyTable({ a: { description: 'A', moved: { '/x': '//otro.com' } } }),
    ).toThrow()
  })

  it('rechaza barras invertidas y espacios: un navegador los lee como otro origen', () => {
    for (const target of ['/\\otro.com', '/\\/otro.com', '/\totro.com', '/ //otro.com', '/a\nb']) {
      expect(
        () => buildLegacyTable({ a: { description: 'A', moved: { '/x': target } } }),
        JSON.stringify(target),
      ).toThrow(/fuera del sitio/)
    }
  })
})

describe('loadLegacyTable', () => {
  it('con una fila mala no tira el sitio: avisa y se queda sin redirecciones', () => {
    const log = vi.fn()

    const table = loadLegacyTable({ a: { description: 'A', gone: ['/Mala'] } }, log)

    expect(table.size).toBe(0)
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/legacy-urls\.json.*\/Mala/))
  })

  it('con datos buenos da la tabla entera', () => {
    const log = vi.fn()
    expect(loadLegacyTable({ a: { description: 'A', gone: ['/x'] } }, log).size).toBe(1)
    expect(log).not.toHaveBeenCalled()
  })
})

describe('isLegacySource', () => {
  it('dice si un slug es una URL de la tabla', () => {
    expect(isLegacySource('home')).toBe(true)
    expect(isLegacySource('cart')).toBe(true)
    expect(isLegacySource('aprendizaje-escudero')).toBe(false)
  })
})

describe('legacyKey', () => {
  it('normaliza la ruta: minúsculas y sin barra final', () => {
    expect(legacyKey('/Home')).toBe('/home')
    expect(legacyKey('/home/')).toBe('/home')
    expect(legacyKey('/metalogro-astrub')).toBe('/metalogro-astrub')
  })

  it('deja fuera las rutas con subruta: la tabla solo tiene URL de primer nivel', () => {
    expect(legacyKey('/')).toBeNull()
    expect(legacyKey('/api/health')).toBeNull()
    expect(legacyKey('/_next/static/chunk.js')).toBeNull()
  })
})

describe('lookupLegacyUrl', () => {
  it('da el 301 o el 410 de una URL antigua', () => {
    expect(lookupLegacyUrl('/home')).toEqual({ status: 301, to: '/' })
    expect(lookupLegacyUrl('/logros')).toEqual({ status: 301, to: '/metalogros' })
    expect(lookupLegacyUrl('/metalogro-astrub')).toEqual({
      status: 301,
      to: '/metalogros#astrub',
    })
    expect(lookupLegacyUrl('/cart')).toEqual({ status: 410 })
    expect(lookupLegacyUrl('/WIP/')).toEqual({ status: 410 })
  })

  it('no toca lo que no está en la tabla', () => {
    expect(lookupLegacyUrl('/aprendizaje-escudero')).toBeNull()
    expect(lookupLegacyUrl('/')).toBeNull()
    expect(lookupLegacyUrl('/admin')).toBeNull()
  })
})

describe('la tabla de legacy-urls.json', () => {
  it('se construye sin errores: sin repetidas, sin cadenas, sin rutas propias', () => {
    expect(LEGACY_URLS.size).toBeGreaterThan(0)
  })

  it('cada sección dice de dónde salen sus URL', () => {
    for (const [name, section] of Object.entries(sections)) {
      expect(section.description, name).toMatch(/\S/)
    }
  })

  it('B-06: los hubs viejos van a la portada y /logros a /metalogros', () => {
    for (const from of ['/home', '/index', '/inicio-20']) {
      expect(lookupLegacyUrl(from)).toEqual({ status: 301, to: '/' })
    }
    expect(lookupLegacyUrl('/logros')).toEqual({ status: 301, to: '/metalogros' })
  })

  it('B-06: las páginas de prueba y /cart dan 410', () => {
    for (const from of ['/wip', '/hielos-test', '/pruebas', '/cart']) {
      expect(lookupLegacyUrl(from), from).toEqual({ status: 410 })
    }
  })

  it('B-06: /subscribe, la suscripción de Squarespace, va a /premium', () => {
    expect(lookupLegacyUrl('/subscribe')).toEqual({ status: 301, to: '/premium' })
  })

  it('B-06: las páginas -datos eran la checklist entera del embed: van a su checklist', () => {
    expect(lookupLegacyUrl('/checklist-silvestre-datos')).toEqual({
      status: 301,
      to: '/checklist-silvestre',
    })
    expect(lookupLegacyUrl('/checklist-hielos-datos')).toEqual({
      status: 301,
      to: '/checklist-dofus-de-los-hielos',
    })
    expect(lookupLegacyUrl('/checklist-nebuloso-datos')).toEqual({
      status: 301,
      to: '/checklist-nebuloso',
    })
  })

  it('B-05: los 32 metalogros van a su ancla de /metalogros, la del slug sin «metalogro-»', () => {
    const moved = Object.entries(sections.metalogros.moved ?? {})
    // Las que no van al ancla de su slug: Squarespace borró la «ñ» de la de los koalaks y el
    // ancla de ahora la lleva como «n» (src/lib/redirects/lost-letters.ts).
    const renamed = [
      '/metalogro-alineamiento-misiones',
      '/metalogro-misiones-principales',
      '/metalogro-montaa-de-los-koalaks',
    ]
    const pages = moved.filter(([from]) => !renamed.includes(from))
    expect(pages).toHaveLength(32)
    for (const [from, to] of pages) {
      expect(to).toBe(`/metalogros#${from.replace(/^\/metalogro-/, '')}`)
    }
    expect(lookupLegacyUrl('/metalogro-montaa-de-los-koalaks')).toEqual({
      status: 301,
      to: '/metalogros#montana-de-los-koalaks',
    })
    expect(lookupLegacyUrl('/metalogro-alineamiento-misiones')).toEqual({
      status: 301,
      to: '/metalogros#alineamiento',
    })
  })

  it('B-05: /metalogro-misiones-principales va a las misiones de mundo', () => {
    // Nueve guías de Torre lo enlazan; en Squarespace ya daba 404.
    expect(lookupLegacyUrl('/metalogro-misiones-principales')).toEqual({
      status: 301,
      to: '/metalogros#misiones-de-mundo',
    })
  })

  it('B-04: los esbozos van a su página de logro con 301 desde el corte, o dan 410', () => {
    const stubs = sections.stubs
    // pnpm redirects:stubs --cutover quitó la marca temporal el 2026-12-01: ahora son 301.
    expect(stubs.permanent).toBeUndefined()
    expect(lookupLegacyUrl('/no-hay-cosa-mas-sana-que-una-manzana')).toEqual({
      status: 301,
      to: '/un-ciudadano-modelo',
    })
    // 86 esbozos siguen vacíos (scripts/redirects/stubs.ts): 9 son guías de Dofus En
    // preparación, /cart va con los hubs, /metalogro-alineamiento-misiones con los metalogros,
    // y los de una página de logro En preparación no tienen fila (404 hasta que se publique).
    expect(Object.keys(stubs.moved ?? {})).toHaveLength(4)
    expect(stubs.gone ?? []).toHaveLength(32)
  })

  it('B-04: un esbozo que Torre llenó después es una guía: sin fila, la guía responde', () => {
    // La cadena de Forjalava, la de Zurcarák y los «Se busca» que daban 307 o 410.
    for (const path of [
      '/corazon-de-piedra',
      '/a-contrapelo',
      '/hablar-con-el-dios-zurcarak',
      '/se-busca-atcham',
      '/se-busca-boarus',
    ]) {
      expect(lookupLegacyUrl(path)).toBeNull()
    }
  })

  it('los hubs y los metalogros son estables: 301', () => {
    expect(sections.hubs.permanent).toBeUndefined()
    expect(sections.metalogros.permanent).toBeUndefined()
  })

  it('un esbozo cuya página de logro está En preparación no tiene fila: 404, no 410', () => {
    expect(lookupLegacyUrl('/se-busca-darma')).toBeNull()
    expect(lookupLegacyUrl('/formacion-de-primer-ao')).toBeNull()
  })

  it('no redirige lo que sigue vivo en Squarespace y se porta después', () => {
    for (const pending of [
      '/clases-1',
      '/feca-1',
      '/mazmorra-crunchidor',
      '/aviso-legal',
      '/mascotas',
      '/team-builder',
      '/sets-y-clases',
      '/minotobola-de-nawidad',
      '/pagina-nueva',
      '/en-guardia',
      '/metalogro-krosmoz',
      '/checklist-silvestre',
    ]) {
      expect(lookupLegacyUrl(pending), pending).toBeNull()
    }
  })
})
