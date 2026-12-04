import { describe, expect, it } from 'vitest'

import { ALIGNMENT_FIRST_NUMBER, numberAlignmentLists } from '../../scripts/alignment/quest-numbers'
import type { LexicalState } from '../../scripts/import/rich-text'

// En Squarespace, /metalogro-alineamiento numeraba las 100 misiones de cada bando, y los
// jugadores las buscan por ese número. Cada página de grado (En guardia, De cabo acabo…) lleva
// diez seguidas de cada bando en una lista con viñetas que empieza por «Brakmar:» o «Bonta:».
// numberAlignmentLists saca ese título de la lista y numera las misiones como entonces.

const text = (value: string, format = 0) => ({
  mode: 'normal',
  text: value,
  type: 'text',
  style: '',
  detail: 0,
  format,
  version: 1,
})

const item = (value: number, children: unknown[]) => ({
  type: 'listitem',
  value,
  format: '',
  indent: 0,
  version: 1,
  children,
  direction: null,
})

const questItem = (value: number, slug: string) =>
  item(value, [
    {
      type: 'link',
      fields: { url: `/${slug}`, newTab: false, linkType: 'custom' },
      format: '',
      indent: 0,
      version: 3,
      children: [text(`Misión ${slug}.`)],
      direction: null,
    },
  ])

const bulletList = (label: string, quests = 10) => ({
  tag: 'ul',
  type: 'list',
  start: 1,
  format: '',
  indent: 0,
  version: 1,
  listType: 'bullet',
  direction: null,
  children: [
    item(1, [text(label, 1)]),
    ...Array.from({ length: quests }, (_, at) => questItem(at + 2, `mision-${at + 1}`)),
  ],
})

const state = (...children: unknown[]) =>
  ({
    root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children },
  }) as unknown as LexicalState

const children = (value: LexicalState) =>
  (value as unknown as { root: { children: Record<string, unknown>[] } }).root.children

describe('numberAlignmentLists', () => {
  it('saca «Brakmar:» de la lista y numera sus misiones desde el número de la página', () => {
    const result = numberAlignmentLists(state(bulletList('Brakmar:')), 71)

    expect(result.numbered).toBe(1)
    const [label, list] = children(result.state)
    expect(label).toMatchObject({ type: 'paragraph', children: [{ text: 'Brakmar:', format: 1 }] })
    expect(list).toMatchObject({ type: 'list', tag: 'ol', listType: 'number', start: 71 })
    const items = list.children as { value: number; children: { fields: { url: string } }[] }[]
    expect(items.map((entry) => entry.value)).toEqual([71, 72, 73, 74, 75, 76, 77, 78, 79, 80])
    expect(items[0].children[0].fields.url).toBe('/mision-1')
    expect(items[9].children[0].fields.url).toBe('/mision-10')
  })

  it('numera las dos listas, Bonta y Brakmar, y deja lo demás como está', () => {
    const intro = { type: 'paragraph', version: 1, children: [text('Las misiones:')] }
    const result = numberAlignmentLists(
      state(intro, bulletList('Bonta:'), bulletList('Brakmar:')),
      1,
    )

    expect(result.numbered).toBe(2)
    const nodes = children(result.state)
    expect(nodes.map((node) => node.type)).toEqual([
      'paragraph',
      'paragraph',
      'list',
      'paragraph',
      'list',
    ])
    expect(nodes[0]).toEqual(intro)
    expect(nodes[2]).toMatchObject({ tag: 'ol', start: 1 })
    expect(nodes[4]).toMatchObject({ tag: 'ol', start: 1 })
  })

  it('cuenta una misión sin enlace, que también tiene su número', () => {
    const list = bulletList('Bonta:')
    list.children[3] = item(4, [text('La forja de la felicidad.')])

    const result = numberAlignmentLists(state(list), 51)

    const items = children(result.state)[1].children as { value: number }[]
    expect(items.map((entry) => entry.value)).toEqual([51, 52, 53, 54, 55, 56, 57, 58, 59, 60])
  })

  it('no toca una lista que no empieza por el bando ni una que no tiene diez misiones', () => {
    const other = bulletList('Orden del Ojo Atento:')
    const short = bulletList('Brakmar:', 6)

    const result = numberAlignmentLists(state(other, short), 1)

    expect(result.numbered).toBe(0)
    expect(children(result.state)).toEqual([other, short])
  })

  it('una segunda pasada no cambia nada', () => {
    const once = numberAlignmentLists(state(bulletList('Brakmar:')), 91)
    const twice = numberAlignmentLists(once.state, 91)

    expect(twice.numbered).toBe(0)
    expect(twice.state).toEqual(once.state)
  })
})

describe('ALIGNMENT_FIRST_NUMBER', () => {
  it('reparte las 100 misiones de cada bando, diez por página de grado', () => {
    expect(Object.values(ALIGNMENT_FIRST_NUMBER)).toEqual([1, 11, 21, 31, 41, 51, 61, 71, 81, 91])
    expect(ALIGNMENT_FIRST_NUMBER['comando-y-mando']).toBe(71)
  })
})
