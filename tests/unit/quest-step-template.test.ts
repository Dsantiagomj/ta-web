import { describe, expect, it } from 'vitest'

import { dropEmptyStepsOnPublish, QuestGuides } from '@/collections/QuestGuides'
import { guideContent } from '@/lib/guides/page'
import {
  isBlankRichText,
  questStepTemplate,
  TEMPLATE_STEP_COUNT,
  withoutEmptySteps,
} from '@/lib/guides/step-template'

function text(value: string) {
  return {
    root: {
      type: 'root',
      children: [{ type: 'paragraph', children: value ? [{ type: 'text', text: value }] : [] }],
    },
  }
}

const media = { id: 7, url: '/media/paso.png', width: 800, height: 600, alt: 'Paso' }

describe('plantilla de pasos de una guía de misión', () => {
  it('trae 15 pasos, cada uno con un texto y dos capturas vacíos', () => {
    const template = questStepTemplate()
    expect(TEMPLATE_STEP_COUNT).toBe(15)
    expect(template).toHaveLength(15)
    for (const step of template) {
      expect(step).toEqual({
        blockType: 'step',
        body: [{ blockType: 'richText' }, { blockType: 'image' }, { blockType: 'image' }],
      })
    }
  })

  it('da una copia nueva cada vez', () => {
    expect(questStepTemplate()).not.toBe(questStepTemplate())
    expect(questStepTemplate()[0]).not.toBe(questStepTemplate()[0])
  })

  it('es el contenido por defecto de una guía de misión', () => {
    const tabs = QuestGuides.fields.find((field) => field.type === 'tabs')
    const body =
      tabs?.type === 'tabs'
        ? tabs.tabs.flatMap((tab) => tab.fields).find((f) => 'name' in f && f.name === 'body')
        : undefined
    expect(body && 'defaultValue' in body && body.defaultValue).toBe(questStepTemplate)
  })
})

describe('texto vacío', () => {
  it('cuenta como vacío sin estado, con párrafos vacíos, espacios o saltos de línea', () => {
    expect(isBlankRichText(undefined)).toBe(true)
    expect(isBlankRichText(null)).toBe(true)
    expect(isBlankRichText(text(''))).toBe(true)
    expect(isBlankRichText(text('   '))).toBe(true)
    expect(
      isBlankRichText({
        root: {
          type: 'root',
          children: [{ type: 'paragraph', children: [{ type: 'linebreak' }] }],
        },
      }),
    ).toBe(true)
  })

  it('no está vacío con texto o con una imagen dentro', () => {
    expect(isBlankRichText(text('Habla con Otomai'))).toBe(false)
    expect(
      isBlankRichText({
        root: { type: 'root', children: [{ type: 'upload', value: 7 }] },
      }),
    ).toBe(false)
  })
})

describe('quitar los huecos de la plantilla', () => {
  it('quita los pasos que se quedaron como en la plantilla', () => {
    expect(withoutEmptySteps(questStepTemplate())).toEqual([])
  })

  it('quita la captura que sobra de un paso usado y deja el resto', () => {
    const body = [
      {
        blockType: 'step',
        id: 'a',
        body: [
          { blockType: 'richText', content: text('Habla con Otomai') },
          { blockType: 'image', image: 7 },
          { blockType: 'image' },
        ],
      },
      ...questStepTemplate(),
    ]
    expect(withoutEmptySteps(body)).toEqual([
      {
        blockType: 'step',
        id: 'a',
        body: [
          { blockType: 'richText', content: text('Habla con Otomai') },
          { blockType: 'image', image: 7 },
        ],
      },
    ])
  })

  it('deja un paso vacío que tiene posición', () => {
    const step = { blockType: 'step', x: 4, y: -18, body: [{ blockType: 'image' }] }
    expect(withoutEmptySteps([step])).toEqual([{ blockType: 'step', x: 4, y: -18, body: [] }])
  })

  it('deja un paso que ya estaba vacío, como antes', () => {
    const step = { blockType: 'step', body: [] }
    expect(withoutEmptySteps([step])).toEqual([step])
  })

  it('no toca los bloques de fuera de los pasos ni los demás bloques de un paso', () => {
    const intro = { blockType: 'image' }
    const step = { blockType: 'step', body: [{ blockType: 'fight', monsters: [] }] }
    const body = [intro, step]
    const result = withoutEmptySteps(body)
    expect(result).toEqual([intro, step])
    expect(result[1]).toBe(step)
  })
})

describe('página de un borrador con la plantilla', () => {
  it('no pinta los huecos vacíos', () => {
    const body = [
      {
        blockType: 'step' as const,
        id: 'a',
        body: [
          { blockType: 'richText' as const, id: 't', content: text('Habla con Otomai') },
          { blockType: 'image' as const, id: 'i', image: media },
          { blockType: 'image' as const, id: 'j' },
        ],
      },
      ...questStepTemplate(),
    ]
    const content = guideContent({ title: 'Guía', body } as Parameters<typeof guideContent>[0])
    expect(content.steps).toHaveLength(1)
    expect(content.steps[0].blocks.map((block) => block.kind)).toEqual(['richText', 'image'])
  })
})

describe('al guardar una guía de misión', () => {
  const run = (data: Record<string, unknown>, query: Record<string, unknown> = {}) =>
    dropEmptyStepsOnPublish({ data, req: { query } } as never)

  it('un borrador del panel conserva los huecos', () => {
    const body = questStepTemplate()
    expect(run({ _status: 'draft', body }, { draft: 'true' })).toEqual({ _status: 'draft', body })
  })

  it('al publicar desde el panel los quita', () => {
    const data = { _status: 'published', body: questStepTemplate() }
    expect(run(data, { draft: 'true' })).toEqual({ _status: 'published', body: [] })
    expect(run(data)).toEqual({ _status: 'published', body: [] })
  })

  it('fuera del panel los quita aunque sea borrador, porque se valida igual', () => {
    expect(run({ _status: 'draft', body: questStepTemplate() })).toEqual({
      _status: 'draft',
      body: [],
    })
  })

  it('sin cuerpo en lo que se guarda no toca nada', () => {
    expect(run({ title: 'Guía' })).toEqual({ title: 'Guía' })
  })
})
