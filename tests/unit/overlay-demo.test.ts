import { describe, expect, it } from 'vitest'

import { overlayDemo } from '@/lib/guides/overlay-demo'
import type { GuideStep } from '@/lib/guides/page'

// La muestra de «Encima del juego» al final de una guía: una captura suya y tres pasos seguidos.

const image = (src: string) => ({ src, width: 800, height: 500 })
const step = (text: string, shot?: string): GuideStep => ({
  key: text,
  blocks: [
    {
      kind: 'richText',
      key: `${text}-t`,
      content: {
        root: { children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
      } as never,
    },
    ...(shot
      ? [{ kind: 'image' as const, key: shot, image: image(shot), alt: '', priority: false }]
      : []),
  ],
})

describe('overlayDemo', () => {
  it('empieza en el primer paso con captura que tiene otros dos detrás', () => {
    const steps = [step('Uno.'), step('Dos.', '/dos.webp'), step('Tres.'), step('Cuatro.')]
    expect(overlayDemo({ steps })).toEqual({
      shot: image('/dos.webp'),
      steps: [
        { number: 2, text: 'Dos.' },
        { number: 3, text: 'Tres.' },
        { number: 4, text: 'Cuatro.' },
      ],
      total: 4,
    })
  })

  it('un paso sin texto no sale en la ventana', () => {
    const steps = [step('', '/a.webp'), step('Dos.', '/b.webp'), step('Tres.'), step('Cuatro.')]
    expect(overlayDemo({ steps })?.shot.src).toBe('/b.webp')
  })

  it('sin captura, o con menos de tres pasos, no hay muestra', () => {
    expect(overlayDemo({ steps: [step('Uno.'), step('Dos.'), step('Tres.')] })).toBeNull()
    expect(overlayDemo({ steps: [step('Uno.', '/a.webp'), step('Dos.')] })).toBeNull()
    expect(overlayDemo({ steps: [] })).toBeNull()
  })

  it('de un paso largo salen las frases que caben, o hasta una palabra', () => {
    const long = `Habla con Oto Mustam [7,-19]. ${'Baja a la alcantarilla y sigue. '.repeat(6)}`
    const steps = [step(long, '/a.webp'), step('palabra '.repeat(40)), step('Tres.')]
    const [first, second] = overlayDemo({ steps })!.steps
    expect(first!.text).toMatch(/^Habla con Oto Mustam \[7,-19\]\. .*sigue\.$/)
    expect(first!.text.length).toBeLessThanOrEqual(130)
    expect(second!.text).toMatch(/palabra…$/)
  })
})
