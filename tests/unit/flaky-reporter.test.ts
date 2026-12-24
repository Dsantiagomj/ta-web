import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import FlakyReporter, { flakySummary, type FlakyTest } from '../e2e/flaky-reporter'

const flaky: FlakyTest = {
  file: 'tests/e2e/kofi.spec.ts',
  line: 12,
  title: 'chromium › Ko-fi › abre el panel',
  failures: 1,
  error: 'Error: expect(locator).toBeVisible() failed\n\nLocator: getByRole("dialog")',
}

describe('flakySummary', () => {
  it('cuenta las pruebas y las nombra con su archivo y su primer error', () => {
    const summary = flakySummary('E2E 2/4', [flaky, { ...flaky, line: 40, title: 'otra' }])

    expect(summary).toContain('### E2E 2/4: 2 pruebas pasaron solo al reintentar')
    expect(summary).toContain('`tests/e2e/kofi.spec.ts:12`')
    expect(summary).toContain('chromium › Ko-fi › abre el panel')
    expect(summary).toContain('Error: expect(locator).toBeVisible() failed')
    expect(summary).not.toContain('Locator: getByRole')
    expect(summary).toContain('`tests/e2e/kofi.spec.ts:40`')
  })

  it('con una sola lo dice en singular', () => {
    expect(flakySummary('E2E 1/4', [flaky])).toContain(
      '### E2E 1/4: 1 prueba pasó solo al reintentar',
    )
  })

  it('sin ninguna también lo dice, para que el silencio no se confunda con un fallo', () => {
    expect(flakySummary('E2E 1/4', [])).toBe('E2E 1/4: ninguna prueba necesitó reintento.\n')
  })

  it('un título o un error con barras, etiquetas o colores no rompe la tabla', () => {
    const summary = flakySummary('E2E', [
      { ...flaky, title: 'a | b <b>', error: '\u001b[31mError: x | y <main>\u001b[39m' },
    ])

    expect(summary).toContain('a \\| b &lt;b&gt;')
    expect(summary).toContain('Error: x \\| y &lt;main&gt;')
    expect(summary).not.toContain('\u001b')
  })
})

describe('FlakyReporter', () => {
  let dir: string
  let file: string

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'flaky-reporter-'))
    file = path.join(dir, 'summary.md')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(dir, { recursive: true, force: true })
  })

  const testCase = (outcome: string, title: string) => ({
    outcome: () => outcome,
    titlePath: () => ['', 'chromium', 'kofi.spec.ts', title],
    location: { file: path.join(process.cwd(), 'tests/e2e/kofi.spec.ts'), line: 7, column: 1 },
    results: [
      { status: 'failed', errors: [{ message: 'Error: la primera vez' }] },
      { status: 'passed', errors: [] },
    ],
  })

  const run = (tests: unknown[], shard: { current: number; total: number } | null = null) => {
    const reporter = new FlakyReporter({ label: 'E2E' })
    reporter.onBegin({ shard } as never, { allTests: () => tests } as never)
    reporter.onEnd()
  }

  it('escribe en el resumen solo las que pasaron al reintentar, con la parte', () => {
    vi.stubEnv('GITHUB_STEP_SUMMARY', file)

    run(
      [
        testCase('expected', 'bien'),
        testCase('unexpected', 'rota'),
        testCase('flaky', 'inestable'),
      ],
      { current: 3, total: 4 },
    )

    const summary = readFileSync(file, 'utf8')
    expect(summary).toContain('### E2E 3/4: 1 prueba pasó solo al reintentar')
    expect(summary).toContain('`tests/e2e/kofi.spec.ts:7`')
    expect(summary).toContain('chromium › inestable')
    expect(summary).toContain('Error: la primera vez')
    expect(summary).not.toContain('bien')
    expect(summary).not.toContain('rota')
  })

  it('sin GITHUB_STEP_SUMMARY no hace nada', () => {
    vi.stubEnv('GITHUB_STEP_SUMMARY', '')
    expect(() => run([testCase('flaky', 'inestable')])).not.toThrow()
  })

  it('si no puede escribir el resumen, avisa y no tumba las pruebas', () => {
    vi.stubEnv('GITHUB_STEP_SUMMARY', path.join(dir, 'no-existe', 'summary.md'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => run([testCase('flaky', 'inestable')])).not.toThrow()
    expect(warn).toHaveBeenCalledOnce()
  })
})

describe('los informes de Playwright en la CI', () => {
  it.each(['../../playwright.config', '../../playwright.dev-gate.config'])(
    '%s cuenta las que pasan al reintentar',
    async (config) => {
      vi.stubEnv('CI', '1')
      vi.resetModules()
      try {
        const { default: loaded } = (await import(config)) as {
          default: { reporter: [string, unknown?][] }
        }
        expect(loaded.reporter.map(([name]) => name)).toEqual([
          'github',
          'html',
          './tests/e2e/flaky-reporter.ts',
        ])
      } finally {
        vi.unstubAllEnvs()
        vi.resetModules()
      }
    },
  )
})
