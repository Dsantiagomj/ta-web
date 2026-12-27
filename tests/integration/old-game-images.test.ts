import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { gameImageKey, oldGameImageKey } from '@/lib/dofusdb/game-images'
import { deleteOldGameImages, findOldGameImages } from '@/lib/dofusdb/old-game-images'
import { zoneRenderKey } from '@/lib/zones/background'

import { startPayload, tinyPng } from './payload'

// `pnpm media:old-icons`: borra los iconos que vinieron de DofusDB y ya no usa nada, y solo
// cuando el de dofusdude que los sustituye lleva 30 días.

const BASE = 987_000
const ALT = 'iconos-antiguos'
const DAY = 24 * 60 * 60 * 1000
const later = (days: number) => new Date(Date.now() + days * DAY)

let payload: Payload
const ids: Record<string, number> = {}

async function upload(name: string, gameAsset: string | null) {
  const media = await payload.create({
    collection: 'media',
    data: { alt: ALT, gameAsset },
    file: tinyPng(`${ALT}-${name}.png`),
  })
  ids[name] = media.id
}

/** Un icono antiguo y el de dofusdude que lo sustituye. */
async function uploadPair(name: string, kind: 'item' | 'monster' | 'achievement', id: number) {
  await upload(name, oldGameImageKey(kind, id))
  await upload(`${name}-nuevo`, gameImageKey(kind, id))
}

/** Un texto del panel con esos nodos, a cierta profundidad. */
const prose = (...children: object[]) => ({
  root: {
    type: 'root',
    version: 1,
    direction: null,
    format: '' as const,
    indent: 0,
    children: [
      { type: 'quote', version: 1, direction: null, format: '' as const, indent: 0, children },
    ],
  },
})
const image = (name: string) => ({
  type: 'upload',
  version: 3,
  format: '',
  id: `${ALT}-${name}`,
  fields: null,
  relationTo: 'media',
  value: ids[name],
})

const guide = { collection: 'quest-guides', where: { slug: { equals: `${ALT}-guia` } } } as const

async function cleanup() {
  await payload.delete({ collection: 'items', where: { dofusId: { equals: BASE } } })
  await payload.delete(guide)
  await payload.delete({ collection: 'achievement-pages', where: { slug: { equals: ALT } } })
  await payload.delete({ collection: 'media', where: { alt: { equals: ALT } } })
}

/** Solo los de esta prueba: la base la comparten otras. */
async function ready(now: Date) {
  const { ready } = await findOldGameImages(payload, { now })
  return ready.filter(({ id }) => Object.values(ids).includes(id))
}
const names = (rows: { id: number }[]) =>
  Object.keys(ids).filter((name) => rows.some((row) => row.id === ids[name]))

beforeAll(async () => {
  payload = await startPayload()
  await cleanup()
  await uploadPair('sin-uso', 'item', BASE)
  await uploadPair('monstruo-sin-uso', 'monster', BASE)
  await uploadPair('en-uso', 'item', BASE + 1)
  await uploadPair('en-un-texto', 'achievement', BASE)
  await uploadPair('en-una-portada', 'achievement', BASE + 1)
  await uploadPair('en-una-version', 'item', BASE + 2)
  await upload('sin-sustituto', oldGameImageKey('item', BASE + 3))
  await upload('fondo', zoneRenderKey(BASE))
  await upload('de-torre', null)
  await payload.create({
    collection: 'items',
    data: { dofusId: BASE, name: ALT, image: ids['en-uso'] },
  })
  await payload.create({
    collection: 'achievement-pages',
    draft: true,
    data: {
      name: ALT,
      slug: ALT,
      _status: 'draft',
      intro: prose({
        type: 'block',
        version: 2,
        format: '',
        fields: {
          id: ALT,
          blockType: 'proseVideo',
          url: 'https://youtu.be/abcdefghijk',
          poster: ids['en-una-portada'],
        },
      }),
    },
  })
  // La guía deja de usar «en-una-version» en su segundo guardado: queda en la primera versión.
  const body = (background: string | null) => ({
    title: ALT,
    slug: `${ALT}-guia`,
    _status: 'draft' as const,
    background: background ? ids[background] : null,
    body: [{ blockType: 'richText' as const, content: prose(image('en-un-texto')) }],
  })
  const { id } = await payload.create({
    collection: 'quest-guides',
    draft: true,
    data: body('en-una-version'),
  })
  await payload.update({ collection: 'quest-guides', id, draft: true, data: body(null) })
})

afterAll(async () => {
  await cleanup()
  await payload.destroy()
})

describe('los iconos que vinieron de DofusDB', () => {
  it('se pueden borrar los que nada usa: ni una fila, ni un texto, ni una versión antigua', async () => {
    expect(names(await ready(later(31)))).toEqual(['sin-uso', 'monstruo-sin-uso'])
    const { used, waiting } = await findOldGameImages(payload, { now: later(31) })
    expect(used).toBeGreaterThanOrEqual(4)
    // El que no tiene sustituto espera siempre.
    expect(waiting).toBeGreaterThanOrEqual(1)
  })

  it('cada uno espera a que su sustituto lleve 30 días', async () => {
    expect(await ready(later(29))).toEqual([])
  })

  it('un fallo que no es un «se usa» lo para, y no cuenta como que se queda', async () => {
    const rows = await ready(later(31))
    const remove = vi.spyOn(payload, 'delete').mockRejectedValue(new Error('sin almacenamiento'))
    await expect(deleteOldGameImages(payload, rows)).rejects.toThrow('sin almacenamiento')
    remove.mockRestore()
  })

  it('se borran esos y nada más, y el que una página empieza a usar entretanto se queda', async () => {
    const rows = await ready(later(31))
    await payload.update({ ...guide, draft: true, data: { background: ids['monstruo-sin-uso'] } })
    const lines: string[] = []
    expect(await deleteOldGameImages(payload, rows, (line) => lines.push(line))).toEqual({
      deleted: 1,
      kept: 1,
    })
    expect(lines).toEqual([expect.stringContaining('monstruo-sin-uso')])
    const { docs } = await payload.find({
      collection: 'media',
      where: { alt: { equals: ALT } },
      pagination: false,
    })
    expect(names(docs)).toEqual(Object.keys(ids).filter((name) => name !== 'sin-uso'))
  })
})
