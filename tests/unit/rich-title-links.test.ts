import { describe, expect, it } from 'vitest'

import type { SearchIndex } from '@/lib/search/guide-index'
import { withInlineTitleLinks, withTitleLinks } from '@/lib/site/rich-title-links'
import { titleLinks } from '@/lib/site/title-links'

const titles = titleLinks({
  guides: [
    ['Paseo por el bosque', 'paseo-por-el-bosque', null, 50],
    ['Dofus Esmeralda', 'guia-mision-dofus-esmeralda', null, 100],
  ],
} as SearchIndex)

const text = (value: string, format = 0) => ({ type: 'text', text: value, format, version: 1 })
const paragraph = (...children: unknown[]) => ({ type: 'paragraph', version: 1, children })
const root = (...children: unknown[]) => ({ root: { type: 'root', version: 1, children } })
const firstChildren = (state: unknown) =>
  (state as { root: { children: { children: unknown[] }[] } }).root.children[0]!.children

describe('withTitleLinks: texto rico', () => {
  it('un nodo de texto que es entero el título de una página publicada pasa a enlace', () => {
    const state = root(paragraph(text('Paseo por el bosque', 1)))
    expect(firstChildren(withTitleLinks(state, titles))).toEqual([
      {
        type: 'link',
        version: 1,
        fields: { url: '/paseo-por-el-bosque', linkType: 'custom', newTab: false },
        children: [text('Paseo por el bosque', 1)],
      },
    ])
  })

  it('un título dentro de una frase no se enlaza', () => {
    const state = root(paragraph(text('Ve a Paseo por el bosque y sigue')))
    expect(withTitleLinks(state, titles)).toBe(state)
  })

  it('un texto que ya está dentro de un enlace conserva su destino', () => {
    const link = {
      type: 'link',
      version: 1,
      fields: { url: 'https://example.com', linkType: 'custom' },
      children: [text('Dofus Esmeralda')],
    }
    const state = root(paragraph(link))
    expect(withTitleLinks(state, titles)).toBe(state)
  })

  it('una página no se enlaza a sí misma', () => {
    const state = root(paragraph(text('Paseo por el bosque')))
    expect(withTitleLinks(state, titles, { except: '/paseo-por-el-bosque' })).toBe(state)
  })

  it('con espacios alrededor, los espacios quedan fuera del enlace', () => {
    const state = root(paragraph(text(' Dofus Esmeralda ')))
    const [before, link, after] = firstChildren(withTitleLinks(state, titles)) as { type: string }[]
    expect([before, link!.type, after]).toEqual([text(' '), 'link', text(' ')])
  })

  it('un fragmento con formato dentro de una frase no se enlaza', () => {
    const state = root(paragraph(text('Habla con '), text('Paseo por el bosque', 1), text(' hoy')))
    expect(withTitleLinks(state, titles)).toBe(state)
  })

  it('el título que llena el párrafo se enlaza aunque lo siga un signo suelto', () => {
    const state = root(paragraph(text('Paseo por el bosque', 1), text(':')))
    const [link, colon] = firstChildren(withTitleLinks(state, titles)) as { type: string }[]
    expect([link!.type, colon]).toEqual(['link', text(':')])
  })

  it('ni los encabezados ni el código se enlazan', () => {
    const heading = root({
      type: 'heading',
      tag: 'h3',
      version: 1,
      children: [text('Dofus Esmeralda')],
    })
    expect(withTitleLinks(heading, titles)).toBe(heading)
    const code = root(paragraph(text('Dofus Esmeralda', 16)))
    expect(withTitleLinks(code, titles)).toBe(code)
  })
})

describe('withInlineTitleLinks: los títulos dentro de una frase', () => {
  const link = (href: string, ...children: unknown[]) => ({
    type: 'link',
    version: 1,
    fields: { url: href, linkType: 'custom', newTab: false },
    children,
  })

  it('parte el nodo de texto y enlaza solo el título, con su formato', () => {
    const state = root(paragraph(text('Ve a Paseo por el bosque y sigue', 1)))
    expect(firstChildren(withInlineTitleLinks(state, titles))).toEqual([
      text('Ve a ', 1),
      link('/paseo-por-el-bosque', text('Paseo por el bosque', 1)),
      text(' y sigue', 1),
    ])
  })

  it('un salto de línea separa palabras: el título que acaba o empieza junto a él se enlaza', () => {
    const linebreak = { type: 'linebreak', version: 1 }
    const state = root(
      paragraph(text('Ve a Paseo por el bosque'), linebreak, text('Dofus Esmeralda después')),
    )
    expect(firstChildren(withInlineTitleLinks(state, titles))).toEqual([
      text('Ve a '),
      link('/paseo-por-el-bosque', text('Paseo por el bosque')),
      linebreak,
      link('/guia-mision-dofus-esmeralda', text('Dofus Esmeralda')),
      text(' después'),
    ])
  })

  it('no toca un título que ya es enlace, código, encabezados ni la propia página', () => {
    const linked = root(paragraph(link('/otra', text('Ve a Paseo por el bosque'))))
    expect(withInlineTitleLinks(linked, titles)).toBe(linked)
    const code = root(paragraph(text('Paseo por el bosque', 16), text(' y más')))
    expect(withInlineTitleLinks(code, titles)).toBe(code)
    const heading = root({
      type: 'heading',
      tag: 'h2',
      version: 1,
      children: [text('Ve a Paseo por el bosque')],
    })
    expect(withInlineTitleLinks(heading, titles)).toBe(heading)
    const own = root(paragraph(text('Ve a Paseo por el bosque')))
    expect(withInlineTitleLinks(own, titles, { except: '/paseo-por-el-bosque' })).toBe(own)
  })

  it('un título de una palabra solo con singles y palabras de marco', () => {
    const one = titleLinks({ guides: [['Nordalía', 'nordalia', null, 10]] } as SearchIndex)
    const state = root(paragraph(text('Nordalía en curso')))
    expect(withInlineTitleLinks(state, one)).toBe(state)
    expect(firstChildren(withInlineTitleLinks(state, one, { singles: true }))).toEqual([
      link('/nordalia', text('Nordalía')),
      text(' en curso'),
    ])
  })

  it('un título partido en dos nodos de formato distinto no se enlaza', () => {
    const state = root(paragraph(text('Ve a Paseo por ', 0), text('el bosque', 1)))
    expect(withInlineTitleLinks(state, titles)).toBe(state)
  })
})
