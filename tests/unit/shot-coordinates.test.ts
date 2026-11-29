import { describe, expect, it } from 'vitest'

import type { GuideBlock, RichTextState } from '@/lib/guides/page'
import { coordinatesOverShots } from '@/lib/guides/shot-coordinates'
import { stepPin } from '@/lib/guides/step-nav'

// Cada coordenada sobre su captura (DESIGN.md, Steps): los párrafos que solo tienen unas
// coordenadas al final de la prosa, justo antes de N capturas seguidas, pasan a cada captura
// en orden, si son exactamente N.

type Node = Record<string, unknown>

const text = (value: string, format = 0): Node => ({
  type: 'text',
  text: value,
  format,
  version: 1,
})
const paragraph = (...children: Node[]): Node => ({ type: 'paragraph', version: 1, children })
const link = (...children: Node[]): Node => ({
  type: 'link',
  version: 1,
  fields: { url: 'https://dofusdb.fr', linkType: 'custom' },
  children,
})
const root = (...children: Node[]) =>
  ({
    root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children },
  }) as unknown as RichTextState

const prose = (key: string, ...children: Node[]): GuideBlock => ({
  kind: 'richText',
  key,
  content: root(...children),
})
const shot = (key: string): GuideBlock => ({
  kind: 'image',
  key,
  image: { src: `/api/media/file/${key}.webp`, width: 800, height: 500 },
  alt: key,
  priority: false,
})
const callout = (key: string): GuideBlock => ({
  kind: 'callout',
  key,
  variant: 'warning',
  content: root(paragraph(text('[1,1]'))),
})

const children = (block: GuideBlock | undefined): Node[] => {
  if (block?.kind !== 'richText') throw new Error(`no es prosa: ${block?.kind}`)
  return (block.content.root as unknown as { children: Node[] }).children
}
const coordinatesOf = (blocks: GuideBlock[]) =>
  blocks.flatMap((block) => (block.kind === 'image' ? [block.coordinates ?? null] : []))

describe('coordinatesOverShots', () => {
  it('dos párrafos de coordenadas y dos capturas: cada una sobre la suya, en orden', () => {
    const blocks = [
      prose(
        't',
        paragraph(text('Ve a ver a Luci.')),
        paragraph(text('[-8,-4]')),
        paragraph(text('[-7,-3]')),
      ),
      shot('a'),
      shot('b'),
    ]
    const out = coordinatesOverShots(blocks)
    expect(coordinatesOf(out)).toEqual([
      { x: -8, y: -4 },
      { x: -7, y: -3 },
    ])
    // La prosa de antes se queda, sin los párrafos que se fueron a las capturas.
    expect(out.map((block) => block.key)).toEqual(['t', 'a', 'b'])
    expect(children(out[0])).toEqual([paragraph(text('Ve a ver a Luci.'))])
  })

  it('una coordenada y una captura', () => {
    const out = coordinatesOverShots([
      prose('t', paragraph(text('Habla con Luci.')), paragraph(text('[3,-17]'))),
      shot('a'),
    ])
    expect(coordinatesOf(out)).toEqual([{ x: 3, y: -17 }])
    expect(children(out[0])).toHaveLength(1)
  })

  it('tres coordenadas y tres capturas', () => {
    const out = coordinatesOverShots([
      prose('t', paragraph(text('[1,2]')), paragraph(text('[3,4]')), paragraph(text('[5,6]'))),
      shot('a'),
      shot('b'),
      shot('c'),
    ])
    expect(coordinatesOf(out)).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
      { x: 5, y: 6 },
    ])
    // Sin nada más, el bloque de prosa no se queda vacío en la página: se va.
    expect(out.map((block) => block.key)).toEqual(['a', 'b', 'c'])
  })

  it('si no hay tantas coordenadas como capturas, no cambia nada', () => {
    const fewer = [
      prose('t', paragraph(text('Luci.')), paragraph(text('[-8,-4]'))),
      shot('a'),
      shot('b'),
    ]
    expect(coordinatesOverShots(fewer)).toEqual(fewer)
    const more = [
      prose('t', paragraph(text('[1,1]')), paragraph(text('[-8,-4]')), paragraph(text('[-7,-3]'))),
      shot('a'),
      shot('b'),
    ]
    expect(coordinatesOverShots(more)).toEqual(more)
  })

  it('un párrafo con coordenadas y más texto no cuenta', () => {
    const blocks = [
      prose('t', paragraph(text('[-8,-4]')), paragraph(text('Ve a [-7,-3]'))),
      shot('a'),
      shot('b'),
    ]
    expect(coordinatesOverShots(blocks)).toEqual(blocks)
    // Y corta la cuenta: el de antes no llega a la captura.
    const one = [prose('t', paragraph(text('[-8,-4]')), paragraph(text('Ve a [-7,-3]'))), shot('a')]
    expect(coordinatesOverShots(one)).toEqual(one)
  })

  it('la primera coordenada al final de la frase que las presenta también va a su captura', () => {
    // /volver-a-ver-a-dark-vlad-y-seguir-sin-morirse, paso 3 (Torre, 2026-11-29).
    const blocks = [
      prose(
        't',
        paragraph(text('Las posiciones son '), text('[-9,-3]:', 1)),
        paragraph(text('[-9,0]', 1)),
      ),
      shot('a'),
      shot('b'),
    ]
    const out = coordinatesOverShots(blocks)
    expect(coordinatesOf(out)).toEqual([
      { x: -9, y: -3 },
      { x: -9, y: 0 },
    ])
    // La frase se queda, sin la coordenada y con sus dos puntos.
    expect(children(out[0])).toEqual([paragraph(text('Las posiciones son:'))])
    // Sin dos puntos, igual.
    const plain = [
      prose('t', paragraph(text('Las posiciones son [-9,-3]')), paragraph(text('[-9,0]'))),
      shot('a'),
      shot('b'),
    ]
    const outPlain = coordinatesOverShots(plain)
    expect(coordinatesOf(outPlain)).toEqual([
      { x: -9, y: -3 },
      { x: -9, y: 0 },
    ])
    expect(children(outPlain[0])).toEqual([paragraph(text('Las posiciones son'))])
  })

  it('la frase solo presta su coordenada si cierra una lista y cuadra la cuenta', () => {
    // Con otra coordenada en la frase, no se sabe cuál es de la captura.
    const two = [
      prose('t', paragraph(text('Ve de [1,1] a [-9,-3]:')), paragraph(text('[-9,0]'))),
      shot('a'),
      shot('b'),
    ]
    expect(coordinatesOverShots(two)).toEqual(two)
    // Sin ningún párrafo de solo coordenadas detrás, una frase normal no pierde la suya.
    const alone = [prose('t', paragraph(text('Habla con Luci [-9,-3]:'))), shot('a')]
    expect(coordinatesOverShots(alone)).toEqual(alone)
    // Con más capturas que coordenadas, nada.
    const more = [
      prose('t', paragraph(text('Las posiciones son [-9,-3]:')), paragraph(text('[-9,0]'))),
      shot('a'),
      shot('b'),
      shot('c'),
    ]
    expect(coordinatesOverShots(more)).toEqual(more)
    // Con texto detrás de la coordenada, tampoco.
    const after = [
      prose('t', paragraph(text('Ve a [-9,-3] y mira:')), paragraph(text('[-9,0]'))),
      shot('a'),
      shot('b'),
    ]
    expect(coordinatesOverShots(after)).toEqual(after)
  })

  it('un párrafo con un enlace no cuenta', () => {
    const blocks = [prose('t', paragraph(link(text('[-8,-4]')))), shot('a')]
    expect(coordinatesOverShots(blocks)).toEqual(blocks)
  })

  it('unas coordenadas en negrita, partidas en varios textos o con espacios duros, sí', () => {
    const out = coordinatesOverShots([
      prose('t', paragraph(text('[-8,-4]', 1)), paragraph(text(' [-7,', 1), text(' -3] '))),
      shot('a'),
      shot('b'),
    ])
    expect(coordinatesOf(out)).toEqual([
      { x: -8, y: -4 },
      { x: -7, y: -3 },
    ])
  })

  it('los párrafos vacíos entre las coordenadas o tras ellas no cuentan y se van con ellas', () => {
    const out = coordinatesOverShots([
      prose(
        't',
        paragraph(text('Luci.')),
        paragraph(),
        paragraph(text('[-8,-4]')),
        paragraph(text(' ')),
        paragraph(text('[-7,-3]')),
        paragraph(),
      ),
      shot('a'),
      shot('b'),
    ])
    expect(coordinatesOf(out)).toEqual([
      { x: -8, y: -4 },
      { x: -7, y: -3 },
    ])
    // El vacío de antes de la primera coordenada es de la prosa: se queda.
    expect(children(out[0])).toEqual([paragraph(text('Luci.')), paragraph()])
  })

  it('las coordenadas pueden venir en varios bloques de prosa seguidos', () => {
    const out = coordinatesOverShots([
      prose('t1', paragraph(text('Luci.')), paragraph(text('[-8,-4]'))),
      prose('t2', paragraph(text('[-7,-3]'))),
      shot('a'),
      shot('b'),
    ])
    expect(coordinatesOf(out)).toEqual([
      { x: -8, y: -4 },
      { x: -7, y: -3 },
    ])
    expect(out.map((block) => block.key)).toEqual(['t1', 'a', 'b'])
    expect(children(out[0])).toEqual([paragraph(text('Luci.'))])
  })

  it('un bloque que no es prosa corta la cuenta', () => {
    const blocks = [prose('t', paragraph(text('[-8,-4]'))), callout('c'), shot('a')]
    expect(coordinatesOverShots(blocks)).toEqual(blocks)
  })

  it('cada grupo de capturas cuenta solo la prosa que tiene justo encima', () => {
    const out = coordinatesOverShots([
      prose('t1', paragraph(text('[1,1]')), paragraph(text('[2,2]'))),
      shot('a'),
      shot('b'),
      prose('t2', paragraph(text('Luego.')), paragraph(text('[3,3]'))),
      shot('c'),
    ])
    expect(coordinatesOf(out)).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 3 },
    ])
    expect(out.map((block) => block.key)).toEqual(['a', 'b', 't2', 'c'])
  })

  it('sin capturas, o con capturas sin coordenadas encima, no cambia nada', () => {
    const blocks = [prose('t', paragraph(text('[1,1]'))), shot('a'), shot('b')]
    expect(coordinatesOverShots(blocks)).toEqual(blocks)
    const prosed = [prose('t', paragraph(text('[1,1]')))]
    expect(coordinatesOverShots(prosed)).toEqual(prosed)
  })

  it('no toca los bloques que recibe: vienen de la caché de la página', () => {
    const blocks = [prose('t', paragraph(text('Luci.')), paragraph(text('[1,1]'))), shot('a')]
    const before = structuredClone(blocks)
    coordinatesOverShots(blocks)
    expect(blocks).toEqual(before)
  })
})

describe('stepPin con las coordenadas sobre las capturas', () => {
  it('si las coordenadas del paso pasaron a una captura, sigue sin chincheta repetida', () => {
    const coordinates = { x: -8, y: -4 }
    const blocks = [
      prose('t', paragraph(text('Luci.')), paragraph(text('[-8,-4]')), paragraph(text('[-7,-3]'))),
      shot('a'),
      shot('b'),
    ]
    expect(stepPin({ key: 'p', coordinates, blocks })).toBeUndefined()
    expect(stepPin({ key: 'p', coordinates, blocks: coordinatesOverShots(blocks) })).toBeUndefined()
    expect(
      stepPin({ key: 'p', coordinates: { x: 9, y: 9 }, blocks: coordinatesOverShots(blocks) }),
    ).toEqual({ x: 9, y: 9 })
  })
})
