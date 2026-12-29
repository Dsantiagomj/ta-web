import { describe, expect, it } from 'vitest'

import { contrastedColor, contrastRatio } from '@/lib/theme/contrast'

describe('contrastRatio', () => {
  it('es el de WCAG 2.x', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
    // Arcano oscuro: ink sobre bg, 16,62 en DESIGN.md.
    expect(contrastRatio('#f1eeff', '#110f1b')).toBeCloseTo(16.62, 1)
  })
})

describe('contrastedColor', () => {
  const GROUND = { dark: '#181c29', light: '#ebe6dd' }
  const readable = (color: string | undefined) => contrastedColor(color, GROUND, 4.5)

  it('un color que ya se lee se queda como está', () => {
    expect(readable('#b0d62d')?.dark).toBe('#b0d62d')
  })

  it('si no, se aclara en el modo oscuro y se oscurece en el claro lo justo para llegar', () => {
    expect(contrastRatio('#875cd2', GROUND.dark)).toBeLessThan(4.5)
    for (const color of ['#b0d62d', '#47c4ff', '#875cd2', '#d18b23', '#dee9f6']) {
      const { dark, light } = readable(color)!
      expect(contrastRatio(dark, GROUND.dark), color).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(light, GROUND.light), color).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('acepta el color corto y en mayúsculas, como el panel; sin uno válido, nada', () => {
    expect(readable('#FFF')).toEqual(readable('#ffffff'))
    expect(readable(undefined)).toBeUndefined()
    expect(readable('verde')).toBeUndefined()
  })
})
