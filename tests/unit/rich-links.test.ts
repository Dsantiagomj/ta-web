import { describe, expect, it } from 'vitest'

import { linkHref, safeHref } from '@/lib/guides/rich-links'

// Un enlace interno del editor puede apuntar a cualquier colección (lexicalEditor por
// defecto): las que viven en /<slug> llevan a su página; el resto queda como texto.

const internal = (relationTo: string, value: unknown) => ({
  linkType: 'internal' as const,
  doc: { relationTo, value },
})

describe('linkHref, enlace interno', () => {
  it('a una guía de misión lleva a /<slug>', () => {
    expect(linkHref(internal('quest-guides', { slug: 'el-destino' }))).toBe('/el-destino')
  })

  it.each(['achievement-pages', 'dofus-guides', 'pages', 'checklists'])(
    'a %s Publicada lleva a /<slug>',
    (relationTo) => {
      expect(linkHref(internal(relationTo, { slug: 'emotes', state: 'published' }))).toBe('/emotes')
    },
  )

  // En preparación, /<slug> de un logro o una guía de Dofus da 404, y el de una página suelta
  // o una checklist lleva a su `legacyHref`.
  it.each(['achievement-pages', 'dofus-guides', 'pages', 'checklists'])(
    'a %s En preparación lleva a su página de Squarespace, o a nada',
    (relationTo) => {
      const legacy = 'https://www.torrentearcano.com/emotes'
      expect(
        linkHref(internal(relationTo, { slug: 'emotes', state: 'preparing', legacyHref: legacy })),
      ).toBe(legacy)
      expect(linkHref(internal(relationTo, { slug: 'emotes', state: 'preparing' }))).toBeNull()
    },
  )

  it('a una colección sin página pública, o sin poblar, a nada', () => {
    expect(linkHref(internal('class-pages', { slug: 'feca-1' }))).toBeNull()
    expect(linkHref(internal('media', { filename: 'a.png' }))).toBeNull()
    expect(linkHref(internal('achievement-pages', 7))).toBeNull()
    expect(linkHref(internal('achievement-pages', null))).toBeNull()
  })
})

describe('safeHref', () => {
  it('deja pasar rutas del sitio, anclas, web y correo', () => {
    expect(safeHref('/guia')).toBe('/guia')
    expect(safeHref('#paso-2')).toBe('#paso-2')
    expect(safeHref('https://dofusdb.fr')).toBe('https://dofusdb.fr')
    expect(safeHref('mailto:torre@example.com')).toBe('mailto:torre@example.com')
  })

  it('descarta otros protocolos y las rutas que el navegador lee como otro dominio', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull()
    expect(safeHref('//evil.example')).toBeNull()
    // El navegador trata «\» como «/» en http(s): «/\evil.example» lleva a evil.example.
    expect(safeHref('/\\evil.example')).toBeNull()
    expect(safeHref('\\\\evil.example')).toBeNull()
  })

  it.each([
    '/\t/evil.example',
    '/\n/evil.example',
    '/\r\\evil.example',
    '/\t\\evil.example',
    '\t/\t/evil.example',
  ])('descarta %j: el navegador quita tabuladores y saltos de línea y queda «//host»', (href) => {
    expect(safeHref(href)).toBeNull()
  })

  it('devuelve el enlace sin tabuladores ni saltos de línea', () => {
    expect(safeHref('/gu\nia')).toBe('/guia')
  })
})
