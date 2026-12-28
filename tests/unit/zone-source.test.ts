import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { watermarkCrop } from '@/lib/zones/background'
import { cropZoneRender, gameZoneSource } from '@/lib/zones/fill'

import { fixtureClient, releaseFixture } from '../fixtures/dofusdude/client'

// De dónde salen los mapas y los renders de un fondo de zona, sin red: lo que se lee de la
// versión de dofusdude y lo que se rechaza antes de guardar nada en Media.

const jpeg = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 30, g: 90, b: 140 } } })
    .jpeg()
    .toBuffer()

afterEach(() => vi.unstubAllGlobals())

describe('los mapas de una subzona', () => {
  it('trae los suyos con su posición, su mundo y si son de exterior', async () => {
    const source = gameZoneSource(fixtureClient())
    expect(await source.maps(757)).toEqual([
      { id: 66192641, posX: -36, posY: -89, worldMap: 1, outdoor: true },
    ])
    // Una sala de mazmorra, con más bits en m_flags que muchos exteriores.
    expect(await source.maps(977)).toEqual([expect.objectContaining({ outdoor: false })])
  })

  it('van por ID, aunque la tabla los traiga en otro orden', async () => {
    const release = releaseFixture()
    const [room] = release.maps_information.filter((map) => map.subAreaId === 757)
    release.maps_information = [30, 10, 20].map((id) => ({ ...room!, id }))
    const maps = await gameZoneSource(fixtureClient(release)).maps(757)
    expect(maps.map((map) => map.id)).toEqual([10, 20, 30])
  })

  it('una subzona sin mapas no tiene ninguno', async () => {
    expect(await gameZoneSource(fixtureClient()).maps(7)).toEqual([])
  })

  it('la tabla se descarga una sola vez para todas las subzonas', async () => {
    const client = fixtureClient()
    const file = vi.spyOn(client, 'file')
    const source = gameZoneSource(client)
    await Promise.all([source.maps(757), source.maps(977)])
    await source.maps(757)
    expect(file.mock.calls).toEqual([['3.8.4.9', 'maps_information']])
  })

  it('si la descarga falla, la siguiente subzona lo vuelve a intentar', async () => {
    const client = fixtureClient()
    vi.spyOn(client, 'file').mockRejectedValueOnce(new Error('GitHub respondió 503'))
    const source = gameZoneSource(client)
    await expect(source.maps(757)).rejects.toThrow('GitHub respondió 503')
    expect(await source.maps(757)).toHaveLength(1)
  })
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
    expect((await gameZoneSource(fixtureClient()).render(123)).equals(image)).toBe(true)
    expect(fetch).toHaveBeenCalledWith(
      'https://api.dofusdb.fr/img/maps/1/123.jpg',
      expect.anything(),
    )
  })

  it('una respuesta que no es 2xx es un error con el mapa', async () => {
    answer(new Response('no', { status: 404 }))
    await expect(gameZoneSource(fixtureClient()).render(123)).rejects.toThrow(
      'DofusDB respondió 404 al render 123',
    )
  })

  it('una página de error con un 200 no pasa por imagen', async () => {
    answer(new Response('<html>', { headers: { 'content-type': 'text/html' } }))
    await expect(gameZoneSource(fixtureClient()).render(123)).rejects.toThrow('no es una imagen')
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
