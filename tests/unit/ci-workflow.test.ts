import { readFileSync } from 'node:fs'

import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

import { FULL_CHECK, TESTS_CHECK } from '../../scripts/ci/release-gate'

// El CI (.github/workflows/ci.yml). Los topes de tiempo van en ci-timeouts.test.ts y qué corre
// cada cambio en ci-scope.test.ts.
const workflow = load(readFileSync('.github/workflows/ci.yml', 'utf8')) as {
  on: { push: { branches: string[] } }
  concurrency: { group: string; 'cancel-in-progress': string }
  jobs: Record<
    string,
    {
      name: string
      if?: string
      needs?: string | string[]
      strategy?: { matrix: { part: unknown } }
      steps: { run?: string; if?: string; uses?: string; with?: Record<string, unknown> }[]
    }
  >
}

// La puerta del release pide «Pruebas completas», que solo sale con un push.
it('corre en cada push a main y a la rama de un release', () => {
  expect(workflow.on.push.branches).toEqual(['main', 'release/v*'])
})

// Con un solo grupo para main, un push esperaba a que acabara el CI del anterior: hasta diez
// minutos parado antes de cada release.
it('en main cada commit corre sin esperar al anterior; en un PR, el push nuevo cancela', () => {
  expect(workflow.concurrency).toEqual({
    group: "ci-${{ github.event_name == 'pull_request' && github.ref || github.sha }}",
    'cancel-in-progress': "${{ github.event_name == 'pull_request' }}",
  })
})

describe('el CI reducido de main', () => {
  const { jobs } = workflow

  it('Cambios mira la historia de main, no solo el último commit', () => {
    const { steps } = jobs.changes
    expect(steps.find((step) => step.uses?.startsWith('actions/checkout@'))?.with).toEqual({
      'fetch-depth': "${{ github.event_name == 'pull_request' && 2 || 50 }}",
    })
    expect(steps.some((step) => /ci-scope\.ts --main "\$BEFORE"/.test(step.run ?? ''))).toBe(true)
  })

  // release.yml busca este nombre (scripts/ci/release-gate.ts): solo puede salir en verde si
  // corrió todo.
  it('«Pruebas completas» solo sale con el alcance completo y Pruebas en verde', () => {
    expect(jobs.pruebas.name).toBe(TESTS_CHECK)
    const full = jobs['pruebas-completas']
    expect(full.name).toBe(FULL_CHECK)
    expect(full.needs).toEqual(['changes', 'pruebas'])
    // Sin always(): si Pruebas falla, este job se salta.
    expect(full.if).toBe("github.event_name == 'push' && needs.changes.outputs.scope == 'full'")
  })

  it('con solo novedades corre las E2E de su página en un job; con lo demás, las cuatro partes', () => {
    const { e2e } = jobs
    expect(e2e.strategy?.matrix.part).toBe(
      `\${{ fromJSON(needs.changes.outputs.scope == 'news' && '["novedades"]' || '[1, 2, 3, 4]') }}`,
    )
    const run = e2e.steps.find((step) => step.run?.startsWith('pnpm test:e2e '))?.run
    expect(run).toContain("matrix.part == 'novedades' && 'tests/e2e/novedades.spec.ts'")
    expect(run).toContain("format('--shard={0}/4', matrix.part)")
  })
})
