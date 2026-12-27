import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildPlaces, type BoardPlaces } from '@/lib/board/places'
import { readPlacesSource } from '@/lib/board/places-cache'

import { startPayload } from './payload'

// Los sitios del tablero salen de lo publicado, como lo ve un visitante: ni borradores, ni
// checklists en preparación, ni lo que Torre ocultó.
let payload: Payload
let places: BoardPlaces

const PREFIX = 'prueba-tablero'
const QUEST = 990_801
const BOSS = 990_802
const DUNGEONS = { seen: 990_803, hidden: 990_804 }

async function cleanUp() {
  for (const [collection, where] of [
    ['checklists', { slug: { like: PREFIX } }],
    ['quest-guides', { slug: { like: PREFIX } }],
    ['quests', { dofusId: { equals: QUEST } }],
    ['dungeons', { dofusId: { in: Object.values(DUNGEONS) } }],
    ['monsters', { dofusId: { equals: BOSS } }],
  ] as const) {
    await payload.delete({ collection, where, overrideAccess: true })
  }
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  const quest = await payload.create({
    collection: 'quests',
    data: { dofusId: QUEST, name: 'El barbero de prueba', levelMin: 180 },
  })
  const boss = await payload.create({
    collection: 'monsters',
    data: { dofusId: BOSS, name: 'Rey Pruebas', levels: [200], boss: true },
  })
  for (const [dofusId, name, hidden] of [
    [DUNGEONS.seen, 'Palacio de pruebas', false],
    [DUNGEONS.hidden, 'Palacio oculto', true],
  ] as const) {
    await payload.create({
      collection: 'dungeons',
      data: { dofusId, name, level: 200, bosses: [boss.id], correction: { hidden } },
    })
  }
  const guide = (slug: string, _status: 'published' | 'draft') =>
    payload.create({
      collection: 'quest-guides',
      data: {
        title: `Guía ${slug}`,
        slug: `${PREFIX}-${slug}`,
        quest: quest.id,
        summary: { needs: { notes: '1 x Mazmorra Palacio de pruebas.' } },
        _status,
      },
      draft: _status === 'draft',
    })
  await guide('guia', 'published')
  await guide('guia-borrador', 'draft')
  const checklist = (slug: string, order: number, data: object, _status = 'published' as const) =>
    payload.create({
      collection: 'checklists',
      data: {
        name: `Checklist ${slug}`,
        slug: `${PREFIX}-${slug}`,
        order,
        state: 'published',
        steps: [
          {
            title: 'La sala del trono',
            segments: [{ kind: 'plain', text: 'Mata al rey.' }],
            bosses: [boss.id],
            quests: [{ quest: quest.id, kind: 'mandatory' }],
          },
        ],
        _status,
        ...data,
      },
      draft: false,
    })
  await checklist('pasos', 80, {})
  await checklist('preparacion', 81, { state: 'preparing' })
  await payload.create({
    collection: 'checklists',
    data: {
      name: 'Borrador',
      slug: `${PREFIX}-borrador`,
      order: 82,
      state: 'published',
    },
    draft: true,
  })
  await checklist('almas', 83, { kind: 'souls', soulsQuest: quest.id })
  places = buildPlaces(await readPlacesSource(payload))
}, 60_000)

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

const ours = (slugs: Record<string, unknown>) =>
  Object.keys(slugs)
    .filter((slug) => slug.startsWith(PREFIX))
    .sort()

describe('los sitios del tablero, leídos de Payload', () => {
  it('solo cuentan las checklists de pasos y las guías publicadas', () => {
    expect(ours(places.checklists)).toEqual([`${PREFIX}-pasos`])
    expect(ours(places.guides)).toEqual([`${PREFIX}-guia`])
  })

  it('un paso pide la mazmorra de su jefe, sus misiones y él mismo; una oculta, no', () => {
    const [step] = places.checklists[`${PREFIX}-pasos`]!.steps
    expect(places.steps[step!]).toMatchObject({
      n: 1,
      // El título que escribió Torre, no la primera frase del texto.
      name: 'La sala del trono',
      targets: [`dungeon:${DUNGEONS.seen}`, `quest:${QUEST}`, `step:${step}`],
    })
    expect(places.targets[`dungeon:${DUNGEONS.seen}`]).toEqual({
      name: 'Palacio de pruebas',
      boss: 'Rey Pruebas',
      level: 200,
    })
    expect(places.targets[`dungeon:${DUNGEONS.hidden}`]).toBeUndefined()
  })

  it('una guía pide la mazmorra que nombra y su misión', () => {
    expect(places.guides[`${PREFIX}-guia`]?.targets).toEqual([
      `dungeon:${DUNGEONS.seen}`,
      `quest:${QUEST}`,
    ])
  })
})
