import { describe, expect, it } from 'vitest'

import { cityQuests } from '@/lib/achievements/cities'

// Las misiones de alineamiento no están enlazadas al logro: solo están en el texto de Torre, una lista
// por ciudad. Sus dos formas, como están guardadas en producción.

const text = (value: string) => ({ type: 'text', text: value, version: 1 })
const link = (url: string, value: string) => ({
  type: 'link',
  version: 1,
  fields: { url, linkType: 'custom', newTab: false },
  children: [text(value)],
})
const paragraph = (...children: object[]) => ({ type: 'paragraph', version: 1, children })
const item = (value: number, ...children: object[]) => ({
  type: 'listitem',
  version: 1,
  value,
  children,
})
const list = (...children: object[]) => ({ type: 'list', version: 1, children })
const state = (...children: object[]) => ({ root: { type: 'root', version: 1, children } }) as never

const ranks = state(
  paragraph(text('Brakmar:')),
  list(
    item(54, link('/me-llaman-veneno', 'Me llaman veneno.')),
    item(
      55,
      link('/maestro-espia', 'Maestro espía'),
      text(' y '),
      link('/asesinato-efectuado', 'Asesinato efectuado'),
    ),
  ),
  paragraph(text('Bonta:')),
  list(
    item(54, text('La forja de la felicidad.')),
    item(55, link('/una-nueva-leccion-que-ensear', 'Una nueva lección que enseñar.')),
  ),
)

const orders = state(
  list(
    item(1, text('Brakmar:')),
    item(2, text('Orden del Ojo Putrefacto:')),
    item(3, link('/aprendizaje-discipulo-de-brumario', 'Aprendizaje: Discípulo de Brumario.')),
  ),
  list(
    item(1, text('Bonta:')),
    item(2, text('Orden del Ojo Atento:')),
    item(3, link('/aprendizaje-discipulo-de-silvosse', 'Aprendizaje: Discípulo de Silvosse.')),
  ),
)

describe('cityQuests: las misiones de cada ciudad en el texto de Torre', () => {
  it('Bonta primero, cada una con su número; dos en un punto son dos misiones', () => {
    expect(cityQuests([ranks])).toEqual({
      choice: false,
      cities: [
        {
          city: 'bonta',
          rows: [
            { number: 54, title: 'La forja de la felicidad' },
            {
              number: 55,
              title: 'Una nueva lección que enseñar',
              slug: 'una-nueva-leccion-que-ensear',
            },
          ],
        },
        {
          city: 'brakmar',
          rows: [
            { number: 54, title: 'Me llaman veneno', slug: 'me-llaman-veneno' },
            { number: 55, title: 'Maestro espía', slug: 'maestro-espia' },
            { number: 55, title: 'Asesinato efectuado', slug: 'asesinato-efectuado' },
          ],
        },
      ],
      rest: [null],
    })
  })

  it('las de las órdenes son a elegir: cada una con su orden y sin número', () => {
    expect(cityQuests([null, orders])).toEqual({
      choice: true,
      cities: [
        {
          city: 'bonta',
          rows: [
            {
              title: 'Aprendizaje: Discípulo de Silvosse',
              slug: 'aprendizaje-discipulo-de-silvosse',
              order: 'Orden del Ojo Atento',
            },
          ],
        },
        {
          city: 'brakmar',
          rows: [
            {
              title: 'Aprendizaje: Discípulo de Brumario',
              slug: 'aprendizaje-discipulo-de-brumario',
              order: 'Orden del Ojo Putrefacto',
            },
          ],
        },
      ],
      rest: [null, null],
    })
  })

  it('lo demás que escribió Torre se queda como aviso', () => {
    const own = paragraph(text('Habla con Amayiro.'))
    const mixed = state(own, ...(orders as { root: { children: object[] } }).root.children)
    const { rest } = cityQuests([mixed])!
    expect(rest).toEqual([state(own)])
  })

  it('sin las dos ciudades, o sin un solo enlace en una, no hay nada que repartir', () => {
    expect(cityQuests([])).toBeNull()
    expect(
      cityQuests([state(paragraph(text('Bonta:')), list(item(1, link('/a', 'A'))))]),
    ).toBeNull()
    expect(
      cityQuests([
        state(
          paragraph(text('Bonta:')),
          list(item(1, link('/a', 'A'))),
          paragraph(text('Brakmar:')),
          list(item(1, text('B'))),
        ),
      ]),
    ).toBeNull()
  })

  it('un borrador sin raíz no rompe la vista previa', () => {
    expect(cityQuests([{} as never, undefined])).toBeNull()
  })
})
