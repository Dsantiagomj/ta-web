import type { Payload, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Media, QuestGuide, User } from '@/payload-types'

import { createPanelUser, startPayload, tinyPng } from './payload'

/** Un párrafo en el formato de Lexical, para los campos de texto enriquecido. */
function paragraph(text: string) {
  return {
    root: {
      type: 'root',
      format: '' as const,
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      children: [
        {
          type: 'paragraph',
          format: '' as const,
          indent: 0,
          version: 1,
          direction: 'ltr' as const,
          textFormat: 0,
          textStyle: '',
          children: [
            { type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 },
          ],
        },
      ],
    },
  }
}

type Body = NonNullable<QuestGuide['body']>
type Step = Extract<Body[number], { blockType: 'step' }>

const PREFIX = 'plantilla-pasos'

/** Lo que manda el botón «Guardar borrador» del panel: ?draft=true en la petición. */
const panelDraftRequest = { query: { draft: 'true' } } as unknown as Partial<PayloadRequest>

function shape(body: QuestGuide['body']) {
  return (body ?? []).map((block) =>
    block.blockType === 'step'
      ? (block.body ?? []).map((inner) => inner.blockType)
      : block.blockType,
  )
}

// Una guía de misión nueva trae 15 pasos con un texto y dos capturas (lo que hacía Torre en
// Squarespace). Los huecos que no usa se quitan al publicar.
describe('plantilla de pasos de una guía de misión', () => {
  let payload: Payload
  let editor: User
  let shot: Media

  beforeAll(async () => {
    payload = await startPayload()
    editor = await createPanelUser(payload, 'editor')
    shot = await payload.create({
      collection: 'media',
      data: { alt: `${PREFIX} captura` },
      file: tinyPng(),
    })
  })

  afterAll(async () => {
    await payload.delete({
      collection: 'quest-guides',
      where: { slug: { like: PREFIX } },
    })
    await payload.delete({ collection: 'media', id: shot.id })
  })

  async function draftFromPanel(slug: string) {
    return payload.create({
      collection: 'quest-guides',
      data: { title: 'Plantilla', slug },
      draft: true,
      user: editor,
      overrideAccess: false,
      req: panelDraftRequest,
    })
  }

  it('un borrador nuevo del panel guarda los 15 pasos vacíos', async () => {
    const guide = await draftFromPanel(`${PREFIX}-borrador`)
    const saved = await payload.findByID({ collection: 'quest-guides', id: guide.id, draft: true })
    expect(shape(saved.body)).toEqual(
      Array.from({ length: 15 }, () => ['richText', 'image', 'image']),
    )
  })

  it('al publicar quita los huecos que sobran y deja lo que Torre rellenó', async () => {
    const guide = await draftFromPanel(`${PREFIX}-publicada`)
    const [first, ...rest] = (guide.body ?? []) as Step[]
    const filled: Step = {
      ...first,
      body: [
        { ...first.body![0], blockType: 'richText', content: paragraph('Habla con Otomai') },
        { ...first.body![1], blockType: 'image', image: shot.id },
        first.body![2],
      ] as Step['body'],
    }
    const published = await payload.update({
      collection: 'quest-guides',
      id: guide.id,
      data: { _status: 'published', body: [filled, ...rest] },
      user: editor,
      overrideAccess: false,
    })
    expect(shape(published.body)).toEqual([['richText', 'image']])
    const live = await payload.find({
      collection: 'quest-guides',
      where: { id: { equals: guide.id } },
      overrideAccess: false,
    })
    expect(shape(live.docs[0]?.body)).toEqual([['richText', 'image']])
  })

  it('guardar otro borrador desde el panel conserva los huecos', async () => {
    const guide = await draftFromPanel(`${PREFIX}-segundo-borrador`)
    const again = await payload.update({
      collection: 'quest-guides',
      id: guide.id,
      data: { body: guide.body },
      draft: true,
      user: editor,
      overrideAccess: false,
      req: panelDraftRequest,
    })
    expect(again.body).toHaveLength(15)
  })

  it('una guía creada sin cuerpo fuera del panel se guarda sin pasos, como antes', async () => {
    const guide = await payload.create({
      collection: 'quest-guides',
      data: { title: 'Sin cuerpo', slug: `${PREFIX}-sin-cuerpo` },
      user: editor,
      overrideAccess: false,
    })
    expect(guide.body ?? []).toEqual([])
    const read = await payload.findByID({ collection: 'quest-guides', id: guide.id })
    expect(read.body ?? []).toEqual([])
  })
})
