// Las pruebas que pasan solo al reintentar, contadas y con nombre en el resumen de la
// ejecución de CI. Playwright reintenta una vez en CI, y sin esto una prueba inestable sale en
// verde y nadie la ve. Solo informa: no cambia el resultado de las pruebas.
import { appendFileSync } from 'node:fs'
import path from 'node:path'

import type { FullConfig, Reporter, Suite, TestCase } from '@playwright/test/reporter'

export type FlakyTest = {
  file: string
  line: number
  title: string
  /** Cuántas veces falló antes de pasar. */
  failures: number
  /** El mensaje del primer fallo. */
  error: string
}

const ANSI = /\u001b\[[0-9;]*m/g

/** Una línea de texto que cabe en una celda de una tabla de Markdown. */
const cell = (text: string) =>
  (text.replace(ANSI, '').trim().split('\n')[0] ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('|', '\\|')

export function flakySummary(label: string, tests: FlakyTest[]): string {
  if (tests.length === 0) return `${label}: ninguna prueba necesitó reintento.\n`
  const count =
    tests.length === 1
      ? '1 prueba pasó solo al reintentar'
      : `${tests.length} pruebas pasaron solo al reintentar`
  return [
    `### ${label}: ${count}`,
    '',
    '| Prueba | Dónde | Fallos | Primer error |',
    '|---|---|---|---|',
    ...tests.map(
      ({ file, line, title, failures, error }) =>
        `| ${cell(title)} | \`${file}:${line}\` | ${failures} | ${cell(error)} |`,
    ),
    '',
  ].join('\n')
}

function toFlakyTest(test: TestCase): FlakyTest {
  const failed = test.results.filter((result) => result.status !== 'passed')
  // ['', proyecto, archivo, …describe, título]: el archivo ya sale en su columna.
  const [, project, , ...titles] = test.titlePath()
  return {
    file: path.relative(process.cwd(), test.location.file),
    line: test.location.line,
    title: [project, ...titles].filter(Boolean).join(' › '),
    failures: failed.length,
    error: failed[0]?.errors[0]?.message ?? '',
  }
}

export default class FlakyReporter implements Reporter {
  private readonly label: string
  private suite?: Suite
  private shard = ''

  constructor({ label = 'Playwright' }: { label?: string } = {}) {
    this.label = label
  }

  onBegin(config: FullConfig, suite: Suite) {
    this.suite = suite
    if (config.shard) this.shard = ` ${config.shard.current}/${config.shard.total}`
  }

  onEnd() {
    const summaryFile = process.env.GITHUB_STEP_SUMMARY
    if (!summaryFile || !this.suite) return
    const tests = this.suite
      .allTests()
      .filter((test) => test.outcome() === 'flaky')
      .map(toFlakyTest)
    try {
      appendFileSync(summaryFile, flakySummary(this.label + this.shard, tests))
    } catch (error) {
      console.warn('No se pudo escribir el resumen de reintentos:', error)
    }
  }

  printsToStdio() {
    return false
  }
}
