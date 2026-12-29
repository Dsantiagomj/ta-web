import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))

import { docTag } from '@/lib/site/doc-tag'
import type { Quest, User } from '@/payload-types'

import { createPanelUser, startPayload } from './payload'

// Las búsquedas inversas de src/collections/revalidate-dependents.ts contra Postgres de verdad:
// un cambio que leen otras páginas caduca justo las páginas que lo enseñan, ni una más.
//
// Las misiones: A y B van seguidas en el mismo logro de DofusDB (la guía de A enseña la de B en
// «Siguiente misión»); C tiene B de requisito (la guía de C enlaza la de B); X no tiene que ver.

let payload: Payload
let editor: User

const PREFIX = 'prueba-dependientes'
const ACHIEVEMENT_DOFUS_ID = 990_700
const QUEST_IDS = [990_701, 990_702, 990_703, 990_704, 990_705, 990_706]

const quests: Record<'a' | 'b' | 'c' | 'x' | 'd' | 'e', Quest> = {} as never
const guides: Record<'a' | 'b' | 'c' | 'x' | 'd' | 'e', number> = {} as never
const pages: Record<string, number> = {}
let group: number

const slug = (name: string) => `${PREFIX}-${name}`
const expired = () => revalidateTag.mock.calls.map(([tag]) => tag as string)
const guideTag = (name: string) => docTag('quest-guides', slug(`guia-${name}`))
const pageTag = (name: string) => docTag('achievement-pages', slug(`logro-${name}`))

async function cleanUp() {
  await payload.delete({ collection: 'achievement-pages', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'achievement-groups', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'quest-guides', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'quests', where: { dofusId: { in: QUEST_IDS } } })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  editor = await createPanelUser(payload, 'editor')
  const quest = (dofusId: number, data: Partial<Quest>) =>
    payload.create({ collection: 'quests', data: { dofusId, name: `Misión ${dofusId}`, ...data } })
  quests.a = await quest(990_701, { achievement: { dofusId: ACHIEVEMENT_DOFUS_ID, position: 1 } })
  quests.b = await quest(990_702, { achievement: { dofusId: ACHIEVEMENT_DOFUS_ID, position: 2 } })
  quests.c = await quest(990_703, { prerequisites: [quests.b.id] })
  quests.x = await quest(990_704, {})
  quests.d = await quest(990_705, {})
  quests.e = await quest(990_706, {})
  for (const name of ['a', 'b', 'c', 'x', 'd', 'e'] as const) {
    const guide = await payload.create({
      collection: 'quest-guides',
      data: {
        title: `Guía ${name}`,
        slug: slug(`guia-${name}`),
        quest: quests[name].id,
        _status: 'published',
      } as never,
    })
    guides[name] = guide.id
  }
  group = (
    await payload.create({
      collection: 'achievement-groups',
      data: {
        name: 'Metalogro',
        slug: slug('metalogro'),
        state: 'published',
        _status: 'published',
      },
    })
  ).id
  const page = async (name: string, data: Record<string, unknown>) => {
    const created = await payload.create({
      collection: 'achievement-pages',
      data: {
        name: `Logro ${name}`,
        slug: slug(`logro-${name}`),
        state: 'published',
        _status: 'published',
        ...data,
      } as never,
    })
    pages[name] = created.id
  }
  // Las dos del metalogro: una con B y otra con X.
  await page('con-b', { group, quests: [{ quests: [quests.b.id] }] })
  await page('hermana', { group, quests: [{ quests: [quests.x.id] }] })
  // Enseña B en «Necesitarás»: tiene C, que la pide.
  await page('con-c', { quests: [{ quests: [quests.c.id] }] })
  // Enlaza la guía de B en sus requisitos.
  await page('enlaza-b', {
    quests: [{ quests: [quests.x.id] }],
    prerequisites: [{ text: 'Haber hecho B', guide: guides.b }],
  })
  // Nada que ver con B.
  // Una fila con dos misiones: la guía de una depende de si la otra tiene la suya.
  await page('juntas', { quests: [{ quests: [quests.d.id, quests.e.id] }] })
  await page('con-a', { quests: [{ quests: [quests.a.id] }] })
})

afterAll(async () => {
  await cleanUp()
})

beforeEach(() => revalidateTag.mockReset())

describe('caducar las páginas que enseñan un cambio', () => {
  it('el título de una guía caduca la guía anterior, la que la pide y los logros que la enseñan', async () => {
    await payload.update({
      collection: 'quest-guides',
      id: guides.b,
      data: { title: 'Guía b nueva', _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    const tags = expired()
    expect(tags).toEqual(
      expect.arrayContaining([
        guideTag('b'),
        guideTag('a'),
        guideTag('c'),
        pageTag('con-b'),
        pageTag('con-c'),
        pageTag('enlaza-b'),
      ]),
    )
    for (const unrelated of [guideTag('x'), pageTag('hermana'), pageTag('con-a')]) {
      expect(tags).not.toContain(unrelated)
    }
  })

  it('una guía caduca las de las otras misiones de su logro: la enseñan en la cadena del final', async () => {
    await payload.update({
      collection: 'quest-guides',
      id: guides.e,
      data: { title: 'Guía e nueva', _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    const tags = expired()
    expect(tags).toEqual(expect.arrayContaining([guideTag('e'), guideTag('d'), pageTag('juntas')]))
    for (const unrelated of [guideTag('a'), guideTag('b'), guideTag('x')]) {
      expect(tags).not.toContain(unrelated)
    }
  })

  it('el nombre de una página de logro caduca su metalogro y las guías de sus misiones', async () => {
    await payload.update({
      collection: 'achievement-pages',
      id: pages['con-b']!,
      data: { name: 'Logro con b nuevo', _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    const tags = expired()
    expect(tags).toEqual(
      // La guía de X cierra el otro logro del metalogro: enseña cuál es el siguiente.
      expect.arrayContaining([pageTag('con-b'), pageTag('hermana'), guideTag('b'), guideTag('x')]),
    )
    for (const unrelated of [pageTag('con-c'), pageTag('con-a'), guideTag('a'), guideTag('c')]) {
      expect(tags).not.toContain(unrelated)
    }
  })

  it('el nombre de un metalogro caduca sus páginas de logro y las guías de sus misiones', async () => {
    await payload.update({
      collection: 'achievement-groups',
      id: group,
      data: { name: 'Metalogro nuevo', _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    const tags = expired()
    expect(tags).toEqual(
      expect.arrayContaining([pageTag('con-b'), pageTag('hermana'), guideTag('b'), guideTag('x')]),
    )
    for (const unrelated of [pageTag('con-c'), pageTag('con-a'), guideTag('a'), guideTag('c')]) {
      expect(tags).not.toContain(unrelated)
    }
  })
})
