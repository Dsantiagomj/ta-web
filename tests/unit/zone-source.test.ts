import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DofusDbClient } from '@/lib/dofusdb/client'
import { watermarkCrop } from '@/lib/zones/background'
import { cropZoneRender, dofusDbZoneSource } from '@/lib/zones/fill'

// De dónde salen los mapas y los renders de un fondo de zona, con DofusDB simulado: lo que se
// pide y lo que se rechaza antes de guardar nada en Media.

const client = (over: Partial<DofusDbClient>) =>
  ({
    fetchAll: vi.fn(),
    fetchByIds: vi.fn(),
    fetchWhere: vi.fn(),
    ...over,
  }) as unknown as DofusDbClient

const jpeg = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 30, g: 90, b: 140 } } })
    .jpeg()
    .toBuffer()

afterEach(() => vi.unstubAllGlobals())

describe('los mapas de una subzona', () => {
  it('vuelven en el orden de la subzona, aunque DofusDB los dé en otro', async () => {
    const source = dofusDbZoneSource(
      client({
        fetchWhere: vi.fn(async () => [{ mapIds: [30, 10, 20] }]) as never,
        fetchByIds: vi.fn(async () => [{ id: 10 }, { id: 20 }, { id: 30 }]) as never,
      }),
    )
    expect((await source.maps(7)).map((map) => map.id)).toEqual([30, 10, 20])
  })

  it.each([[[]], [[{ mapIds: null }]], [[{ mapIds: [] }]]])(
    'sin la subzona o sin mapas (%j) no hay ninguno y no se piden posiciones',
    async (rows) => {
      const fetchByIds = vi.fn()
      const source = dofusDbZoneSource(
        client({ fetchWhere: vi.fn(async () => rows) as never, fetchByIds }),
      )
      expect(await source.maps(7)).toEqual([])
      expect(fetchByIds).not.toHaveBeenCalled()
    },
  )
})

describe('el render de un mapa', () => {
  const answer = (response: Response) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => response),
    )

  it('trae los bytes de la imagen', async () => {
    const image = await jpeg(4, 4)
    answer(new Response(new Uint8Array(image), { headers: { 'content-type': 'image/jpeg' } }))
    expect((await dofusDbZoneSource(client({})).render(123)).equals(image)).toBe(true)
    expect(fetch).toHaveBeenCalledWith(
      'https://api.dofusdb.fr/img/maps/1/123.jpg',
      expect.anything(),
    )
  })

  it('una respuesta que no es 2xx es un error con el mapa', async () => {
    answer(new Response('no', { status: 404 }))
    await expect(dofusDbZoneSource(client({})).render(123)).rejects.toThrow(
      'DofusDB respondió 404 al render 123',
    )
  })

  it('una página de error con un 200 no pasa por imagen', async () => {
    answer(new Response('<html>', { headers: { 'content-type': 'text/html' } }))
    await expect(dofusDbZoneSource(client({})).render(123)).rejects.toThrow('no es una imagen')
  })
})

describe('cropZoneRender', () => {
  it('guarda un JPEG sin la franja de la marca de DofusDB', async () => {
    const cropped = await sharp(await cropZoneRender(await jpeg(400, 200))).metadata()
    const { width, height } = watermarkCrop(400, 200)
    expect(cropped).toMatchObject({ format: 'jpeg', width, height })
  })

  it('unos bytes que no son una imagen dan error', async () => {
    await expect(cropZoneRender(Buffer.from('no es una imagen'))).rejects.toThrow()
  })
})
