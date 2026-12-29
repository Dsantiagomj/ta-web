import { describe, expect, it } from 'vitest'

import { validateSlug } from '@/collections/QuestGuides'
import { availableSlug } from '@/lib/guides/autofill'
import { isGuideSlug, RESERVED_SLUGS } from '@/lib/guides/slug'
import { guideStrings } from '@/lib/guides/strings'

describe('isGuideSlug', () => {
  it('acepta un slug plano que puede ser la URL de una guía', () => {
    expect(isGuideSlug('seis-pies-bajo-tierra')).toBe(true)
    expect(isGuideSlug('dofus-ocre-2')).toBe(true)
  })

  it('rechaza lo que no es un slug antes de consultar la base', () => {
    for (const value of ['favicon.ico', 'Seis-Pies', 'la-misión', '', 'a--b', '-a', '%2e%2e']) {
      expect(isGuideSlug(value), value).toBe(false)
    }
  })

  it('rechaza las rutas propias del sitio: siempre ganan a una guía', () => {
    for (const slug of [
      'admin',
      'api',
      'sistema',
      'vista-previa',
      'metalogros',
      'guias-dofus',
      'checklists',
      'buscar',
      // La tarjeta de la marca al compartir (/og).
      'og',
    ]) {
      expect(RESERVED_SLUGS).toContain(slug)
      expect(isGuideSlug(slug), slug).toBe(false)
    }
  })
})

describe('validateSlug con las rutas del sitio', () => {
  it('rechaza un slug reservado con un mensaje propio', () => {
    expect(validateSlug('sistema')).toBe(guideStrings.admin.slugReserved('sistema'))
  })
})

// Las rutas de las cuentas de miembros (AUTH-9): sus páginas llegan después, pero ningún
// documento puede quedarse ya con su dirección.
describe('rutas reservadas para las cuentas de miembros', () => {
  const MEMBER_ROUTES = [
    'entrar',
    'cuenta',
    'premium',
    'compacto',
    'guardadas',
    'sin-conexion',
    'planificador',
    'tablero',
    'intercambios',
    'grupo',
  ]

  it('ninguna guía, página ni otro documento de la raíz puede tomarlas', () => {
    for (const slug of MEMBER_ROUTES) {
      expect(RESERVED_SLUGS, slug).toContain(slug)
      expect(isGuideSlug(slug), slug).toBe(false)
      expect(validateSlug(slug), slug).toBe(guideStrings.admin.slugReserved(slug))
    }
  })

  it('un slug parecido sigue siendo libre', () => {
    for (const slug of ['entrar-al-templo', 'mi-cuenta', 'premium-2', 'compacta']) {
      expect(isGuideSlug(slug), slug).toBe(true)
    }
  })
})

describe('la dirección del Almanax', () => {
  it('ningún documento puede quedarse con ella', () => {
    expect(isGuideSlug('almanax')).toBe(false)
    expect(validateSlug('almanax')).toBe(guideStrings.admin.slugReserved('almanax'))
  })
})

describe('la dirección de los juegos', () => {
  it('no la puede ocupar una guía', () => {
    expect(isGuideSlug('juegos')).toBe(false)
    expect(validateSlug('juegos')).toBe(guideStrings.admin.slugReserved('juegos'))
  })
})

describe('la dirección de las novedades', () => {
  it('es del sitio: ningún documento del panel puede tomarla', () => {
    expect(isGuideSlug('novedades')).toBe(false)
    expect(validateSlug('novedades')).toBe(guideStrings.admin.slugReserved('novedades'))
    expect(isGuideSlug('novedades-de-frigost')).toBe(true)
  })
})

describe('availableSlug con las rutas del sitio', () => {
  it('un slug reservado cuenta como ocupado', async () => {
    expect(await availableSlug('sistema', async () => false)).toBe('sistema-2')
  })
})
