import { describe, expect, it } from 'vitest'

import { coverageMarkdown, type CoverageSummary } from '../../scripts/ci/coverage-summary.ts'

const counts = (covered: number, total: number) => ({ covered, total, skipped: 0, pct: 0 })
const file = (lines: [number, number], branches: [number, number] = [0, 0]) => ({
  lines: counts(...lines),
  branches: counts(...branches),
})

const root = '/repo'
const summary: CoverageSummary = {
  total: file([72, 200], [9, 20]),
  '/repo/src/lib/billing/http.ts': file([30, 40], [5, 10]),
  '/repo/src/lib/billing/types.ts': file([10, 10], [0, 0]),
  '/repo/src/lib/zones/fill.ts': file([2, 50], [1, 6]),
  '/repo/src/lib/suelto.ts': file([0, 0]),
  '/repo/src/components/game/Quest.tsx': file([30, 100], [3, 4]),
  '/repo/src/proxy.ts': file([0, 0]),
}

const parts = ['integration.json', 'unit.json']

const rows = (markdown: string) => markdown.split('\n').filter((line) => line.startsWith('| `'))

describe('coverageMarkdown', () => {
  it('da el total de líneas y de ramas', () => {
    expect(coverageMarkdown(summary, root, parts)).toContain(
      '### Cobertura: 36 % de líneas, 45 % de ramas',
    )
  })

  it('suma por carpeta y pone primero la que menos cubre', () => {
    expect(rows(coverageMarkdown(summary, root, parts))).toEqual([
      '| `src/lib/zones` | 4 % | 17 % | 48 |',
      '| `src/components/game` | 30 % | 75 % | 70 |',
      '| `src/lib/billing` | 80 % | 50 % | 10 |',
    ])
  })

  it('una carpeta sin ramas lleva una raya, no un 0 %', () => {
    const only = { total: file([1, 2]), '/repo/src/blocks/Tabla.ts': file([1, 2]) }
    expect(rows(coverageMarkdown(only, root, parts))).toEqual(['| `src/blocks` | 50 % | — | 1 |'])
  })

  it('dice que las E2E no cuentan y que no hay tope', () => {
    expect(coverageMarkdown(summary, root, parts)).toMatch(/E2E no cuentan.*no hay tope/i)
  })

  it('nombra las partes que junta: si falta una, se ve', () => {
    expect(coverageMarkdown(summary, root, parts)).toContain('Partes: integration, unit.')
  })
})
