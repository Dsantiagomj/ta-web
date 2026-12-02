import { describe, expect, it } from 'vitest'

import { validatePaths } from '@/lib/achievements/paths'

describe('validatePaths: las vías de una página de logro', () => {
  it('ninguna vía vale: el logro no se divide', () => {
    expect(validatePaths(undefined)).toBe(true)
    expect(validatePaths(null)).toBe(true)
    expect(validatePaths([])).toBe(true)
  })

  it('dos o más vías valen', () => {
    expect(validatePaths([{ name: 'Traidor' }, { name: 'No traidor' }])).toBe(true)
  })

  it('una sola vía no divide nada: pide al menos dos', () => {
    expect(validatePaths([{ name: 'Traidor' }])).toBe(
      'Escribe al menos dos vías, o deja la lista vacía si el logro no se divide.',
    )
  })

  it('una vía en blanco no vale: no se sabría cuál es cuál', () => {
    expect(validatePaths([{ name: 'Traidor' }, { name: '  ' }])).toBe(
      'Escribe el nombre de cada vía.',
    )
  })
})
