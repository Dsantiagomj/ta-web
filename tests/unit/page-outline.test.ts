import { describe, expect, it } from 'vitest'

import type { GuideBlock, GuideContent } from '@/lib/guides/page'
import { outlinePage } from '@/lib/pages/outline'

// «En esta página» de los textos legales: los apartados y el ancla de cada título.

const heading = (tag: string, ...texts: string[]) => ({
  type: 'heading',
  tag,
  children: texts.map((text) => ({ type: 'text', text })),
})
const richText = (...children: object[]) =>
  ({ kind: 'richText', content: { root: { type: 'root', children } } }) as unknown as GuideBlock
const content = (intro: GuideBlock[], outro: GuideBlock[] = []): GuideContent => ({
  intro,
  steps: [],
  outro,
})
const ids = (blocks: GuideBlock[]) =>
  blocks.flatMap((block) => {
    const { children } = (
      block as unknown as { content: { root: { children: { id?: string }[] } } }
    ).content.root
    return children.map((node) => node.id)
  })

describe('outlinePage', () => {
  it('saca los títulos grandes sin su número, también partidos en varios textos', () => {
    const { headings } = outlinePage(
      content([
        richText(heading('h2', '1. Qué datos ', 'tratamos'), { type: 'paragraph', children: [] }),
        richText(heading('h1', 'Contacto'), heading('h3', 'Por correo')),
      ]),
    )
    expect(headings).toEqual([
      { id: 'que-datos-tratamos', text: 'Qué datos tratamos' },
      { id: 'contacto', text: 'Contacto' },
    ])
  })

  it('pone el ancla en el mismo título que enlaza y deja lo demás como estaba', () => {
    const intro = [richText(heading('h2', '2. Cookies'), heading('h3', 'Propias'))]
    const before = structuredClone(intro)
    const out = outlinePage(content(intro))
    expect(ids(out.content.intro)).toEqual(['cookies', undefined])
    // El contenido viene de la caché: no se toca.
    expect(intro).toEqual(before)
  })

  it('dos títulos iguales no comparten ancla, aunque estén en bloques distintos', () => {
    const { headings } = outlinePage(
      content([richText(heading('h2', 'Cambios'))], [richText(heading('h2', '8. Cambios'))]),
    )
    expect(headings.map(({ id }) => id)).toEqual(['cambios', 'cambios-2'])
  })

  it('un título sin letras no lleva ancla y un bloque vacío no falla', () => {
    const callout = { kind: 'callout' } as unknown as GuideBlock
    const empty = { kind: 'richText', content: null } as unknown as GuideBlock
    expect(outlinePage(content([callout, empty, richText(heading('h2', '…'))])).headings).toEqual(
      [],
    )
  })
})
