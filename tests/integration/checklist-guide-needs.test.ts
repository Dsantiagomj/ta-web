import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { checklistView } from '@/lib/checklists/page'
import { readChecklist } from '@/lib/checklists/queries'
import type { Checklist } from '@/payload-types'

import { startPayload } from './payload'

// «Necesitarás» de los pasos sale de las guías publicadas de sus misiones: los objetos que enlazan
// y los que nombran sus notas. Con `needsFromGuides` apagado, de las filas guardadas.

let payload: Payload

const PREFIX = 'prueba-cgn'
const QUESTS = { published: 990_501, draft: 990_502 }
const ITEMS = { wheat: 990_511, dofus: 990_512, given: 990_513, extra: 990_514, shown: 990_515 }

async function cleanUp() {
  for (const [collection, where] of [
    ['checklists', { slug: { like: PREFIX } }],
    ['quest-guides', { slug: { like: PREFIX } }],
    ['quests', { dofusId: { in: Object.values(QUESTS) } }],
    ['items', { dofusId: { in: Object.values(ITEMS) } }],
  ] as const) {
    await payload.delete({ collection, where, overrideAccess: true })
  }
}

let steps: NonNullable<Checklist['steps']>

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  const item = async (dofusId: number, name: string, typeId: number, superTypeId: number) =>
    (
      await payload.create({
        collection: 'items',
        data: { dofusId, name, typeId, superTypeId },
      })
    ).id
  const wheat = await item(ITEMS.wheat, 'Trigo de prueba', 34, 9)
  const dofus = await item(ITEMS.dofus, 'Dofus de prueba', 23, 13)
  // Un objeto de misión: la misión lo da, no se junta.
  const given = await item(ITEMS.given, 'Muestra de prueba', 80, 6)
  const extra = await item(ITEMS.extra, 'Pan de prueba', 33, 6)
  // Un recurso que la misión solo pide enseñar: se conserva.
  const shown = await item(ITEMS.shown, 'Flauta de prueba', 34, 9)
  const objectives = [{ dofusId: 1, kind: 'show' as const, itemId: ITEMS.shown }]
  const quest = async (dofusId: number, name: string) =>
    (
      await payload.create({
        collection: 'quests',
        data: { dofusId, name, stages: [{ dofusId: 1, objectives }] },
      })
    ).id
  const published = await quest(QUESTS.published, 'Con guía de prueba')
  const draft = await quest(QUESTS.draft, 'Con borrador de prueba')
  const guide = (slug: string, questId: number, _status: 'published' | 'draft') =>
    payload.create({
      collection: 'quest-guides',
      data: {
        title: slug,
        slug: `${PREFIX}-${slug}`,
        quest: questId,
        summary: {
          needs: {
            items: [
              { item: dofus, quantity: 1 },
              { item: given, quantity: 1 },
              { item: shown, quantity: 1 },
            ],
            notes: '12 x Trigo de prueba.\n1 x Combate solitario.',
          },
        },
        _status,
      },
      draft: _status === 'draft',
    })
  await guide('publicada', published, 'published')
  await guide('borrador', draft, 'draft')
  steps = [
    {
      quests: [
        { quest: published, kind: 'mandatory' },
        { quest: draft, kind: 'mandatory' },
      ],
      needs: [
        { item: wheat, quests: [published], note: 'Para el pan' },
        { item: extra, quantity: 2, category: 'consumables' },
      ],
    },
  ]
}, 60_000)

afterAll(cleanUp)

const needsOf = async (slug: string, data: Partial<Checklist>) => {
  const doc = await payload.create({
    collection: 'checklists',
    data: {
      name: slug,
      slug: `${PREFIX}-${slug}`,
      order: 95,
      state: 'published',
      steps,
      _status: 'published',
      ...data,
    },
  })
  const read = await readChecklist(payload, doc.slug)
  return checklistView({ ...read!, siteUrl: '' }).steps[0].needs.map((group) => [
    group.category,
    group.rows.map((row) => [row.name, row.quantity, row.note, row.reusable]),
  ])
}

it('una checklist nueva saca los objetos de las guías publicadas y les suma sus excepciones', async () => {
  expect(await needsOf('nueva', {})).toEqual([
    [
      'resources',
      [
        ['Flauta de prueba', 1, undefined, true],
        ['Trigo de prueba', 12, 'Para el pan', undefined],
      ],
    ],
    ['consumables', [['Pan de prueba', 2, undefined, undefined]]],
    ['equipment', [['Dofus de prueba', 1, undefined, true]]],
  ])
})

it('una fila escrita por el código anterior, sin el interruptor, cuenta como apagada', async () => {
  const doc = await payload.create({
    collection: 'checklists',
    data: {
      name: 'vieja',
      slug: `${PREFIX}-vieja`,
      order: 96,
      state: 'published',
      steps,
      _status: 'published',
    },
  })
  await payload.db.drizzle.execute(
    sql`UPDATE checklists SET needs_from_guides = NULL WHERE id = ${doc.id}`,
  )
  const read = await readChecklist(payload, doc.slug)
  expect(read!.checklist.steps![0].needs).toHaveLength(2)
})

it('con el interruptor apagado solo salen las filas guardadas', async () => {
  expect(await needsOf('apagada', { needsFromGuides: false })).toEqual([
    ['resources', [['Trigo de prueba', 1, 'Para el pan', undefined]]],
    ['consumables', [['Pan de prueba', 2, undefined, undefined]]],
  ])
})
