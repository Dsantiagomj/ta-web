// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { GuideRichText } from '@/components/game/GuideRichText'
import type { RichTextState } from '@/lib/guides/page'

// Una lista numerada puede empezar en cualquier número (las misiones de alineamiento van del 1
// al 100). Su sangría crece con las cifras del número más largo (--ol-digits, game.css), para
// que «100.» quepa en la columna del texto y no se salga por la izquierda.

const item = (value: number) => ({
  type: 'listitem',
  value,
  format: '',
  indent: 0,
  version: 1,
  direction: null,
  children: [{ type: 'text', text: `Misión ${value}`, format: 0, version: 1 }],
})

const list = (listType: 'number' | 'bullet', values: number[]) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        {
          type: 'list',
          tag: listType === 'number' ? 'ol' : 'ul',
          listType,
          start: values[0],
          format: '',
          indent: 0,
          version: 1,
          direction: null,
          children: values.map(item),
        },
      ],
    },
  }) as unknown as RichTextState

function render(content: RichTextState) {
  const holder = document.createElement('div')
  holder.innerHTML = renderToStaticMarkup(<GuideRichText content={content} />)
  return holder
}

describe('GuideRichText, listas', () => {
  it('una lista numerada lleva su inicio y las cifras de su número más largo', () => {
    const ol = render(list('number', [91, 92, 93, 94, 95, 96, 97, 98, 99, 100])).querySelector('ol')

    expect(ol?.getAttribute('start')).toBe('91')
    expect(ol?.getAttribute('style')).toContain('--ol-digits:3')
    expect([...ol!.querySelectorAll('li')].map((li) => li.getAttribute('value'))).toEqual([
      '91',
      '92',
      '93',
      '94',
      '95',
      '96',
      '97',
      '98',
      '99',
      '100',
    ])
  })

  it('una lista numerada desde el 1 sigue como siempre, con una cifra', () => {
    const ol = render(list('number', [1, 2, 3])).querySelector('ol')

    expect(ol?.className).toBe('list-number')
    expect(ol?.getAttribute('style')).toContain('--ol-digits:1')
  })

  it('una lista con viñetas no cambia', () => {
    const holder = render(list('bullet', [1, 2]))

    expect(holder.querySelector('ul')?.outerHTML).toBe(
      '<ul class="list-bullet"><li class="" value="1">Misión 1</li><li class="" value="2">Misión 2</li></ul>',
    )
  })
})
