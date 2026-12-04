import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { fixAlignmentNumbers } from '../../scripts/alignment/quest-numbers'
import type { LexicalState } from '../../scripts/import/rich-text'
import { startPayload } from './payload'

// Las páginas de grado de alineamiento vuelven a numerar sus misiones como en Squarespace: en
// seco solo informa; con apply, lo publicado se vuelve a publicar numerado y un borrador
// pendiente cambia solo en el borrador. Una segunda pasada no cambia nada.

let payload: Payload

const SLUGS = ['comando-y-mando', 'servicio-a-la-comunidad']

const text = (value: string, format = 0) => ({
  mode: 'normal',
  text: value,
  type: 'text',
  style: '',
  detail: 0,
  format,
  version: 1,
})

const bulletList = (label: string) => ({
  tag: 'ul',
  type: 'list',
  start: 1,
  format: '',
  indent: 0,
  version: 1,
  listType: 'bullet',
  direction: null,
  children: [label, ...Array.from({ length: 10 }, (_, at) => `Misión ${at + 1}.`)].map(
    (value, at) => ({
      type: 'listitem',
      value: at + 1,
      format: '',
      indent: 0,
      version: 1,
      direction: null,
      children: [text(value, at === 0 ? 1 : 0)],
    }),
  ),
})

const intro = () =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [bulletList('Brakmar:'), bulletList('Bonta:')],
    },
  }) as unknown as LexicalState

type Root = { root: { children: { type: string; tag?: string; start?: number }[] } }

const shape = (state: unknown) =>
  (state as Root).root.children.map((node) =>
    node.type === 'list' ? `${node.tag}:${node.start}` : node.type,
  )

async function read(slug: string, draft: boolean) {
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: { slug: { equals: slug } },
    draft,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0]!
}

async function cleanUp() {
  await payload.delete({ collection: 'achievement-pages', where: { slug: { in: SLUGS } } })
}

beforeAll(async () => {
  payload = await startPayload()
})

beforeEach(async () => {
  await cleanUp()
  await payload.create({
    collection: 'achievement-pages',
    data: {
      name: 'Comando y mando',
      slug: 'comando-y-mando',
      state: 'published',
      intro: intro(),
      _status: 'published',
    },
  })
  const servicio = await payload.create({
    collection: 'achievement-pages',
    data: {
      name: 'Servicio a la comunidad',
      slug: 'servicio-a-la-comunidad',
      state: 'published',
      intro: intro(),
      _status: 'published',
    },
  })
  // Torre tiene un cambio sin publicar en esta.
  await payload.update({
    collection: 'achievement-pages',
    id: servicio.id,
    data: { name: 'Servicio a la comunidad (borrador)' },
    draft: true,
  })
})

afterAll(async () => {
  await cleanUp()
})

describe('fixAlignmentNumbers', () => {
  it('en seco informa y no guarda nada', async () => {
    const result = await fixAlignmentNumbers(payload, { apply: false })

    expect(result.pages.filter((page) => SLUGS.includes(page.slug))).toEqual([
      { slug: 'comando-y-mando', first: 71, lists: 2, state: 'published' },
      { slug: 'servicio-a-la-comunidad', first: 91, lists: 2, state: 'pending-draft' },
    ])
    expect(result.applied).toBe(0)
    expect(shape((await read('comando-y-mando', false)).intro)).toEqual(['ul:1', 'ul:1'])
  })

  it('numera lo publicado y, con un borrador pendiente, solo el borrador', async () => {
    const result = await fixAlignmentNumbers(payload, { apply: true })

    expect(result.applied).toBe(2)
    const numbered = ['paragraph', 'ol:71', 'paragraph', 'ol:71']
    const comando = await read('comando-y-mando', false)
    expect(comando._status).toBe('published')
    expect(shape(comando.intro)).toEqual(numbered)

    expect(shape((await read('servicio-a-la-comunidad', false)).intro)).toEqual(['ul:1', 'ul:1'])
    const draft = await read('servicio-a-la-comunidad', true)
    expect(draft.name).toBe('Servicio a la comunidad (borrador)')
    expect(shape(draft.intro)).toEqual(['paragraph', 'ol:91', 'paragraph', 'ol:91'])
  })

  it('una segunda pasada no cambia nada', async () => {
    await fixAlignmentNumbers(payload, { apply: true })
    const again = await fixAlignmentNumbers(payload, { apply: true })

    expect(again.applied).toBe(0)
    expect(again.pages.find((page) => page.slug === 'comando-y-mando')?.lists).toBe(0)
  })
})
