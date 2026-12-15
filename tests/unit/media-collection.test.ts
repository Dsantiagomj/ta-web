import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'

import { Media, MEDIA_CACHE_CONTROL, validateOptionalUrl } from '@/collections/Media'
import { mediaImageSizes } from '@/lib/media/sizes'

function field(name: string, fields: Field[] = Media.fields): Field {
  const found = fields.find((candidate) => 'name' in candidate && candidate.name === name)
  if (!found) throw new Error(`Falta el campo ${name}`)
  return found
}

describe('colección media', () => {
  it('guarda el texto alternativo y los créditos, traducibles', () => {
    expect(field('alt')).toMatchObject({ type: 'text', localized: true })
    expect(field('credits')).toMatchObject({ type: 'text', localized: true })
  })

  it('el texto alternativo es opcional: una captura se sube sin describirla (Torre, 2026-12-07)', () => {
    expect(field('alt')).not.toHaveProperty('required', true)
  })

  it('genera las variantes AVIF y WebP al subir el archivo, no al pedirlo', () => {
    expect(Media.upload).toMatchObject({ imageSizes: mediaImageSizes })
  })

  it('solo acepta imágenes rasterizadas: nada de SVG, HTML ni otros archivos activos', () => {
    expect(Media.upload).toMatchObject({
      mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'],
    })
  })

  it('ya no guarda una lista de variantes a mano: las variantes son los sizes de Payload', () => {
    const names = Media.fields.map((candidate) => ('name' in candidate ? candidate.name : null))
    expect(names).not.toContain('variants')
  })

  it('la miniatura del panel es la variante WebP más estrecha', () => {
    expect(Media.upload).toMatchObject({ adminThumbnail: 'webp-480' })
  })

  it('guarda la clave del arte del juego importado, única: el refresco no duplica archivos', () => {
    expect(field('gameAsset')).toMatchObject({ type: 'text', unique: true, index: true })
  })

  it('las imágenes se cachean un día en el navegador y en la CDN, y se sirven viejas mientras se refrescan', () => {
    const modify = (
      Media.upload as { modifyResponseHeaders?: (args: { headers: Headers }) => Headers | void }
    ).modifyResponseHeaders
    expect(modify).toBeTypeOf('function')

    const headers = new Headers({ 'Content-Type': 'image/webp', ETag: '"abc"' })
    const result = modify!({ headers }) ?? headers

    expect(result.get('Cache-Control')).toBe(MEDIA_CACHE_CONTROL)
    expect(MEDIA_CACHE_CONTROL).toBe('public, max-age=86400, stale-while-revalidate=604800')
    // No es immutable: regenerar los tamaños reescribe los mismos archivos.
    expect(MEDIA_CACHE_CONTROL).not.toContain('immutable')
    expect(result.get('Content-Type')).toBe('image/webp')
    expect(result.get('ETag')).toBe('"abc"')
  })

  it('guarda la URL original de Squarespace de las imágenes migradas', () => {
    expect(field('originalUrl')).toMatchObject({ type: 'text', validate: validateOptionalUrl })
  })
})

describe('validateOptionalUrl', () => {
  it('acepta vacío, porque las imágenes nuevas no vienen de Squarespace', () => {
    expect(validateOptionalUrl(undefined)).toBe(true)
    expect(validateOptionalUrl(null)).toBe(true)
    expect(validateOptionalUrl('')).toBe(true)
  })

  it('acepta URLs http y https', () => {
    expect(validateOptionalUrl('https://images.squarespace-cdn.com/content/v1/abc/zaap.png')).toBe(
      true,
    )
  })

  it('rechaza lo que no es una URL http o https', () => {
    expect(validateOptionalUrl('zaap.png')).toMatch(/URL/)
    expect(validateOptionalUrl('ftp://ejemplo.com/zaap.png')).toMatch(/URL/)
  })
})
