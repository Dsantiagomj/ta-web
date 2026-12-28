import { describe, expect, it } from 'vitest'

import { FULL_CHECK, releaseGate, TESTS_CHECK } from '../../scripts/ci/release-gate.ts'

// La puerta de release.yml: el commit que se etiqueta tiene Pruebas en verde, y todo lo que no es
// documentación ni novedades pasó el CI completo en ese commit o en uno anterior.

type Checks = Record<string, { tests?: string; full?: string }>

function gate(history: string[], checks: Checks, files: Record<string, string[]> = {}) {
  return releaseGate({
    history,
    check: (sha, name) => {
      const found = name === TESTS_CHECK ? checks[sha]?.tests : checks[sha]?.full
      return found ?? 'ninguna'
    },
    filesSince: (base) => files[base] ?? [],
  })
}

const green = { tests: 'success', full: 'success' }
const light = { tests: 'success', full: 'skipped' }
const NEWS = ['CHANGELOG.md', 'src/lib/news/news.json']

describe('releaseGate', () => {
  it('pasa con el CI completo en verde en el propio commit', () => {
    expect(gate(['a'], { a: green }).ok).toBe(true)
  })

  it('pasa si desde el último CI completo solo hay changelog, novedades y documentación', () => {
    const result = gate(['c', 'b', 'a'], { c: light, b: light, a: green }, { a: NEWS })
    expect(result.ok).toBe(true)
    expect(result.message).toContain('a')
  })

  it.each(['failure', 'in_progress', 'cancelled', 'skipped', 'ninguna'])(
    'no pasa si Pruebas está en %s en el commit',
    (tests) => {
      const result = gate(['b', 'a'], { b: { tests, full: 'success' }, a: green }, { a: NEWS })
      expect(result.ok).toBe(false)
      expect(result.message).toContain(tests)
    },
  )

  it('no pasa si entre medias hay código cuyo CI completo falló, y nombra los archivos', () => {
    const result = gate(
      ['c', 'b', 'a'],
      { c: light, b: { tests: 'failure', full: 'skipped' }, a: green },
      { a: [...NEWS, 'src/lib/x.ts'] },
    )
    expect(result.ok).toBe(false)
    expect(result.message).toContain('src/lib/x.ts')
    expect(result.message).not.toContain('CHANGELOG.md')
  })

  it('si ese CI sigue corriendo, dice que hay que esperarlo', () => {
    const result = gate(
      ['c', 'b', 'a'],
      { c: light, b: { tests: 'in_progress' }, a: green },
      { a: ['src/lib/x.ts'] },
    )
    expect(result.ok).toBe(false)
    expect(result.message).toMatch(/b.*in_progress/)
  })

  it('las pruebas unitarias o un importador también piden el CI completo', () => {
    const result = gate(['b', 'a'], { b: light, a: green }, { a: ['scripts/import/x.ts'] })
    expect(result.ok).toBe(false)
  })

  it('no pasa si ningún commit de la historia tiene el CI completo', () => {
    const result = gate(['b', 'a'], { b: light, a: light })
    expect(result.ok).toBe(false)
    expect(result.message).toContain(FULL_CHECK)
  })

  it('sin historia no pasa', () => {
    expect(gate([], {}).ok).toBe(false)
  })
})
