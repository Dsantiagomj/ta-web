// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { GuideRichText } from '@/components/game/GuideRichText'
import type { RichTextState } from '@/lib/guides/page'

// Torre separa las misiones de cada ciudad con un párrafo «Bonta:» o «Brakmar:» y una lista
// numerada debajo (DESIGN.md, City lists). Esa pareja se pinta como el panel de la ciudad: su
// escudo del juego, su nombre y la lista, con los enlaces en el color de la ciudad.

const text = (value: string, format = 0) => ({ type: 'text', text: value, format, version: 1 })

const paragraph = (...children: object[]) => ({
  type: 'paragraph',
  format: '',
  indent: 0,
  version: 1,
  direction: 'ltr',
  children,
})

const missions = (...names: string[]) => ({
  type: 'list',
  tag: 'ol',
  listType: 'number',
  start: 1,
  format: '',
  indent: 0,
  version: 1,
  direction: null,
  children: names.map((name, index) => ({
    type: 'listitem',
    value: index + 1,
    format: '',
    indent: 0,
    version: 1,
    direction: null,
    children: [
      {
        type: 'link',
        version: 1,
        fields: { url: `/${index + 1}`, linkType: 'custom', newTab: false },
        children: [text(name)],
      },
    ],
  })),
})

const state = (...children: object[]) =>
  ({
    root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children },
  }) as unknown as RichTextState

function render(content: RichTextState) {
  const holder = document.createElement('div')
  holder.innerHTML = renderToStaticMarkup(<GuideRichText content={content} />)
  return holder
}

const BOLD = 1

describe('GuideRichText, listas de Bonta y Brâkmar', () => {
  it('«Bonta:» y «Brakmar:» con su lista debajo salen como el panel de cada ciudad, juntos', () => {
    const html = render(
      state(
        paragraph(text('Bonta:', BOLD)),
        missions('Entrenamiento con Tarche.', 'Pan para los valientes.'),
        paragraph(text('Brakmar:', BOLD)),
        missions('El profesional.', 'Un latigazo.'),
      ),
    )

    const group = html.querySelector('.city-lists')
    expect(group).not.toBeNull()
    const panels = [...group!.querySelectorAll(':scope > .city-list')]
    expect(panels.map((panel) => panel.className)).toEqual([
      'city-list city-list--bonta',
      'city-list city-list--brakmar',
    ])
    expect(panels.map((panel) => panel.querySelector('.city-list__name')?.textContent)).toEqual([
      'Bonta',
      'Brâkmar',
    ])
    expect(
      panels.map((panel) => panel.querySelector('.city-list__name img')?.getAttribute('src')),
    ).toEqual(['/img/game/ciudades/bonta.webp', '/img/game/ciudades/brakmar.webp'])
    expect([...panels[0]!.querySelectorAll('ol a')].map((a) => a.textContent)).toEqual([
      'Entrenamiento con Tarche.',
      'Pan para los valientes.',
    ])
    expect([...panels[1]!.querySelectorAll('ol a')].map((a) => a.getAttribute('href'))).toEqual([
      '/1',
      '/2',
    ])
    // El párrafo «Bonta:» ya es el nombre del panel: no se repite.
    expect(html.textContent).not.toContain('Bonta:')
    expect(html.querySelectorAll(':scope > p')).toHaveLength(0)
  })

  it('reconoce el nombre sin negrita, sin dos puntos, con tilde o en mayúsculas', () => {
    const html = render(
      state(paragraph(text('BONTA')), missions('A'), paragraph(text('Brâkmar :')), missions('B')),
    )

    expect([...html.querySelectorAll('.city-list')].map((panel) => panel.className)).toEqual([
      'city-list city-list--bonta',
      'city-list city-list--brakmar',
    ])
  })

  it('una sola ciudad también sale en su panel', () => {
    const html = render(state(paragraph(text('Brakmar:', BOLD)), missions('El profesional.')))

    expect(html.querySelectorAll('.city-lists > .city-list--brakmar')).toHaveLength(1)
  })

  it('el panel lleva el ambiente de la ciudad, decorativo', () => {
    const html = render(state(paragraph(text('Bonta:')), missions('A')))

    const ambience = html.querySelector('.city-list > .amb')
    expect(ambience?.getAttribute('aria-hidden')).toBe('true')
    expect(html.querySelector('.city-list__mark')?.getAttribute('alt')).toBe('')
  })

  it('sin lista justo debajo, o con más texto en el párrafo, todo queda como lo escribió Torre', () => {
    const html = render(
      state(
        paragraph(text('Bonta:', BOLD)),
        paragraph(text('Las misiones de la ciudad.')),
        missions('A'),
        paragraph(text('Brakmar es la ciudad oscura:')),
        missions('B'),
      ),
    )

    expect(html.querySelector('.city-list')).toBeNull()
    expect([...html.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Bonta:',
      'Las misiones de la ciudad.',
      'Brakmar es la ciudad oscura:',
    ])
    expect(html.querySelectorAll('ol')).toHaveLength(2)
  })

  // Un bloque Texto vacío en un borrador puede llegar sin estado: la página no debe caerse.
  it('un texto sin estado o sin raíz no rompe la página', () => {
    for (const content of [null, undefined, {}, { root: {} }]) {
      expect(() => render(content as unknown as RichTextState)).not.toThrow()
    }
  })
})
