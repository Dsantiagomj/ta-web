import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { refreshChecklistIcons } from '@/lib/dofusdb/checklist-icons'
import {
  gameImageKey,
  oldGameImageKey,
  type FetchGameImages,
  type GameImageKind,
} from '@/lib/dofusdb/game-images'
import type { Checklist, Media } from '@/payload-types'

import { startPayload, tinyPng } from './payload'

// Los iconos que un paso de checklist enlaza en Media: los que vinieron de DofusDB pasan a los
// de dofusdude, también en las versiones.

const SLUG = 'prueba-iconos-de-pasos'
const ICON = 990_501
const EMBLEM = 990_502

const fetchImages: FetchGameImages = async (_kind, ids) =>
  new Map(ids.map((id) => [id, tinyPng().data]))

let payload: Payload
let checklist: Checklist
let own: Media

async function cleanUp() {
  await payload.delete({ collection: 'checklists', where: { slug: { equals: SLUG } } })
  await payload.delete({ collection: 'media', where: { gameAsset: { like: '-image:99050' } } })
  await payload.delete({
    collection: 'media',
    where: { alt: { equals: 'Icono propio de prueba' } },
  })
}

const upload = (alt: string, gameAsset?: string) =>
  payload.create({ collection: 'media', data: { alt, gameAsset }, file: tinyPng() })
const oldIcon = (kind: GameImageKind, id: number) =>
  upload(`${kind} viejo`, oldGameImageKey(kind, id))

async function icons(draft: boolean) {
  const doc = await payload.findByID({
    collection: 'checklists',
    id: checklist.id,
    draft,
    depth: 1,
  })
  return doc.steps!.map((step) => {
    const icon = step.icon as Media
    return icon.gameAsset ?? icon.alt
  })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  own = await upload('Icono propio de prueba')
  const item = await oldIcon('item', ICON)
  const achievement = await oldIcon('achievement', EMBLEM)
  const steps = [item, achievement, own].map((icon, index) => ({
    stepId: `icono-${index}`,
    segments: [{ kind: 'plain' as const, text: `Paso ${index}` }],
    icon: icon.id,
  }))
  checklist = await payload.create({
    collection: 'checklists',
    data: { name: 'Prueba de iconos', slug: SLUG, order: 990, state: 'preparing', steps },
    draft: true,
  })
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('refreshChecklistIcons', () => {
  it('si no se pueden traer, los pasos se quedan como estaban', async () => {
    const counts = await refreshChecklistIcons(payload, {
      fetchImages: async () => {
        throw new Error('GitHub respondió 503')
      },
    })
    expect(counts).toEqual({ imported: 0, reused: 0, failed: 2 })
    expect(await icons(true)).toEqual([
      oldGameImageKey('item', ICON),
      oldGameImageKey('achievement', EMBLEM),
      'Icono propio de prueba',
    ])
  })

  it('cambia los de DofusDB en la checklist y en sus versiones, y no toca los demás', async () => {
    const counts = await refreshChecklistIcons(payload, { fetchImages })

    expect(counts).toEqual({ imported: 2, reused: 0, failed: 0 })
    const expected = [
      gameImageKey('item', ICON),
      gameImageKey('achievement', EMBLEM),
      'Icono propio de prueba',
    ]
    expect(await icons(false)).toEqual(expected)
    expect(await icons(true)).toEqual(expected)
  })

  it('la segunda vez no hay nada que cambiar', async () => {
    expect(await refreshChecklistIcons(payload, { fetchImages })).toEqual({
      imported: 0,
      reused: 0,
      failed: 0,
    })
  })
})
