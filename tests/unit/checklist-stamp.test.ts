import { describe, expect, it } from 'vitest'

import { contentStamp } from '@/lib/checklists/stamp'

// El sello del contenido va en la dirección de cada paso: una copia guardada de otra versión
// tiene otra dirección, así que un paso nunca llega de antes de publicar.

describe('contentStamp', () => {
  const steps = [{ stepId: 'a', label: 'Uno' }]
  const details = { q: {} }

  it('es corto, vale en una dirección y no cambia con lo mismo', () => {
    const stamp = contentStamp('v1', steps, details)
    expect(stamp).toMatch(/^[0-9a-f]{12}$/)
    expect(contentStamp('v1', [{ stepId: 'a', label: 'Uno' }], { q: {} })).toBe(stamp)
  })

  it('cambia con el texto de un paso, con las coordenadas y con el despliegue', () => {
    const all = [
      contentStamp('v1', steps, details),
      contentStamp('v1', [{ stepId: 'a', label: 'Dos' }], details),
      contentStamp('v1', steps, { q: { 1: [null, 1, 2, []] } }),
      contentStamp('v2', steps, details),
    ]
    expect(new Set(all).size).toBe(4)
  })
})
