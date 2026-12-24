import { describe, expect, it } from 'vitest'

import { dots } from '@/lib/text/dots'

describe('dots', () => {
  it('pega el punto a lo de antes, para que ninguna línea empiece por él', () => {
    expect(dots(['Castillo de Arena', 'Nv.\u00a020'])).toBe('Castillo de Arena\u00a0· Nv.\u00a020')
  })

  it('se salta lo que no hay', () => {
    expect(dots([null, 'Pandawa', '', undefined, false, 0])).toBe('Pandawa')
    expect(dots([])).toBe('')
  })
})
