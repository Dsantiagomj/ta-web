import { describe, expect, it } from 'vitest'

import { coverageOptions } from '../../vitest.coverage.mts'

describe('coverageOptions', () => {
  it('sin COVERAGE las pruebas corren como siempre, sin medir', () => {
    const options = coverageOptions({})
    expect(options.coverage.enabled).toBe(false)
    expect(options).not.toHaveProperty('reporters')
  })

  it('con COVERAGE mide y guarda la parte que junta coverage:report', () => {
    const options = coverageOptions({ COVERAGE: 'unit' })
    expect(options.coverage.enabled).toBe(true)
    expect(options.reporters).toEqual([
      'default',
      ['blob', { outputFile: '.vitest-reports/unit.json' }],
    ])
  })

  it('cada parte va a su archivo: una suite no borra la de otra', () => {
    const files = ['unit', 'integration'].map((part) =>
      JSON.stringify(coverageOptions({ COVERAGE: part }).reporters),
    )
    expect(new Set(files).size).toBe(2)
  })

  it('en GitHub no pierde las anotaciones de los fallos', () => {
    const options = coverageOptions({ COVERAGE: 'unit', GITHUB_ACTIONS: 'true' })
    expect(options.reporters).toContain('github-actions')
  })

  it('solo informa: ningún tope puede tumbar las pruebas', () => {
    expect(coverageOptions({ COVERAGE: 'unit' }).coverage).not.toHaveProperty('thresholds')
  })
})
