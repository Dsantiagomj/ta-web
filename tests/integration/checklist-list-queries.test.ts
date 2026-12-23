import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { checklistEntries } from '@/lib/checklists/list'
import { readChecklists } from '@/lib/checklists/queries'

import { startPayload, tinyPng } from './payload'

// Lo que leen el índice /checklists y el menú, como un visitante (overrideAccess: false): las
// checklists publicadas, también las En preparación, en el orden de Torre, con el huevo y el
// color de la guía de su Dofus. Un borrador no sale, tampoco el de la guía de un Dofus.

let payload: Payload
const PREFIX = 'prueba-cl-index'

async function cleanUp() {
  await payload.delete({ collection: 'checklists', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'dofus-guides', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'items', where: { dofusId: { in: [939001, 939002] } } })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  const image = await payload.create({
    collection: 'media',
    data: { alt: 'Huevo de prueba' },
    file: tinyPng(),
  })
  // El huevo que Torre sube en la guía publicada: gana al del objeto.
  const own = await payload.create({
    collection: 'media',
    data: { alt: 'Huevo propio de prueba' },
    file: tinyPng(`${PREFIX}-huevo-propio.png`),
  })
  const item = await payload.create({
    collection: 'items',
    data: { dofusId: 939001, name: 'Dofus de prueba', image: image.id },
  })
  const guide = await payload.create({
    collection: 'dofus-guides',
    data: {
      slug: `${PREFIX}-dofus`,
      name: 'Dofus de prueba',
      order: 1,
      state: 'published',
      color: '#7fd6c2',
      dofus: item.id,
      egg: own.id,
      _status: 'published',
    } as never,
  })
  // Una guía que Torre aún no ha publicado: nada de ella sale. Cada Dofus tiene una sola guía,
  // así que lleva su propio objeto.
  const draftItem = await payload.create({
    collection: 'items',
    data: { dofusId: 939002, name: 'Otro Dofus de prueba', image: image.id },
  })
  const draftGuide = await payload.create({
    collection: 'dofus-guides',
    data: {
      slug: `${PREFIX}-dofus-borrador`,
      name: 'Guía sin publicar',
      order: 2,
      state: 'preparing',
      color: '#d18b23',
      dofus: draftItem.id,
    } as never,
    draft: true,
  })
  const checklists = [
    {
      slug: `${PREFIX}-c`,
      name: 'Tercera',
      order: 3,
      state: 'preparing',
      dofusGuide: draftGuide.id,
      _status: 'published',
    },
    // Sin guía de Dofus, con su corona de huevos (el rush): una guía publicada y una en borrador.
    {
      slug: `${PREFIX}-b`,
      name: 'Segunda',
      order: 2,
      state: 'preparing',
      card: { crown: [draftGuide.id, guide.id] },
      _status: 'published',
    },
    {
      slug: `${PREFIX}-a`,
      name: 'Primera',
      order: 1,
      state: 'published',
      dofusGuide: guide.id,
      _status: 'published',
    },
    { slug: `${PREFIX}-borrador`, name: 'Borrador', order: 0, state: 'preparing' },
  ]
  for (const data of checklists) {
    await payload.create({ collection: 'checklists', data: data as never, draft: !data._status })
  }
})

afterAll(async () => {
  await cleanUp()
})

describe('readChecklists', () => {
  it('como un visitante: lo publicado en su orden, con el huevo y el color de su Dofus', async () => {
    const entries = checklistEntries(await readChecklists(payload)).filter((entry) =>
      entry.slug.startsWith(PREFIX),
    )
    expect(entries.map((entry) => entry.slug)).toEqual([
      `${PREFIX}-a`,
      `${PREFIX}-b`,
      `${PREFIX}-c`,
    ])
    expect(entries[0]).toMatchObject({ href: `/${PREFIX}-a`, color: '#7fd6c2' })
    expect(entries[0]!.egg?.src).toContain(`${PREFIX}-huevo-propio`)
    expect(entries[1]!.egg).toBeUndefined()
  })

  it('con la guía de su Dofus en borrador, la tarjeta sale sin nada de ella', async () => {
    const docs = await readChecklists(payload)
    const doc = docs.find((d) => d.slug === `${PREFIX}-c`)!
    expect(doc.dofusGuide).toBeNull()
    expect(JSON.stringify(doc)).not.toMatch(/Guía sin publicar|#d18b23/)
    const [entry] = checklistEntries([doc])
    expect(entry).toMatchObject({ name: 'Tercera' })
    expect(entry).not.toHaveProperty('egg')
    expect(entry).not.toHaveProperty('color')
  })

  it('de la guía publicada, solo el huevo y el color', async () => {
    const docs = await readChecklists(payload)
    const doc = docs.find((d) => d.slug === `${PREFIX}-a`)!
    expect(Object.keys(doc.dofusGuide as object).sort()).toEqual(['color', 'dofus', 'egg'])
  })

  it('la corona: los huevos y colores de sus guías publicadas, sin las que están en borrador', async () => {
    const docs = await readChecklists(payload)
    const doc = docs.find((d) => d.slug === `${PREFIX}-b`)!
    for (const art of doc.card?.crown ?? []) {
      expect(Object.keys(art as object).sort()).toEqual(['color', 'dofus', 'egg'])
    }
    expect(JSON.stringify(doc)).not.toMatch(/Guía sin publicar|#d18b23/)
    const [entry] = checklistEntries([doc])
    expect(entry!.crown?.map((c) => c.color)).toEqual(['#7fd6c2'])
    expect(entry!.crown![0]!.egg.src).toContain(`${PREFIX}-huevo-propio`)
  })
})
