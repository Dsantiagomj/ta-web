import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

// El workflow de release (.github/workflows/release.yml) es la única vía a producción:
// Railway production no tiene fuente de GitHub. La web y la tarea semanal de los datos del
// juego (.railway/railway.ts, servicio game-data) tienen que salir del mismo commit.

type Step = {
  name?: string
  uses?: string
  with?: Record<string, string | boolean | number>
  env?: Record<string, string>
  run?: string
  'timeout-minutes'?: number
}
type Job = {
  needs?: string | string[]
  environment?: { name: string }
  'timeout-minutes'?: number
  steps: Step[]
}
type Workflow = {
  env: Record<string, string>
  jobs: Record<string, Job>
}

const workflow = load(
  readFileSync(path.join(process.cwd(), '.github/workflows/release.yml'), 'utf8'),
) as Workflow
const deploy = workflow.jobs.deploy
const steps = deploy.steps
const gameData = workflow.jobs['game-data']

function stepIndex(match: (step: Step) => boolean, what: string, list = steps): number {
  const index = list.findIndex(match)
  expect(index, `falta el paso: ${what}`).toBeGreaterThanOrEqual(0)
  return index
}

const runs = (pattern: RegExp) => (step: Step) => pattern.test(step.run ?? '')

const webDeploy = () =>
  stepIndex(runs(/railway up --service "\$RAILWAY_SERVICE"/), 'railway up de la web')
const gameDataDeploy = () =>
  stepIndex(
    runs(/railway up --service "\$RAILWAY_GAME_DATA_SERVICE"/),
    'railway up de game-data',
    gameData.steps,
  )

describe('release.yml despliega la tarea semanal con la web', () => {
  it('apunta a los servicios web y game-data del entorno production', () => {
    expect(workflow.env.RAILWAY_SERVICE).toBe('web')
    expect(workflow.env.RAILWAY_GAME_DATA_SERVICE).toBe('game-data')
    expect(workflow.env.RAILWAY_ENVIRONMENT).toBe('production')
  })

  it.each(['deploy', 'game-data'])('el job %s sube el árbol de la etiqueta', (name) => {
    const list = workflow.jobs[name].steps
    const checkouts = list.filter((step) => step.uses?.startsWith('actions/checkout@'))
    expect(checkouts).toHaveLength(1)
    expect(checkouts[0].with?.ref).toBe('refs/tags/${{ needs.release.outputs.tag }}')
    const up = stepIndex(runs(/railway up /), 'railway up', list)
    expect(up).toBeGreaterThan(list.indexOf(checkouts[0]))
  })

  it('sube game-data al entorno de producción y espera a que acabe', () => {
    const step = gameData.steps[gameDataDeploy()]
    expect(step.run).toMatch(/--environment "\$RAILWAY_ENVIRONMENT"/)
    expect(step.run).toMatch(/--message "\$TAG \(\$GITHUB_SHA\)"/)
    expect(step.run).not.toMatch(/--detach|--ci\b/)
    expect(step.env?.RAILWAY_TOKEN).toBe('${{ secrets.RAILWAY_TOKEN }}')
    expect(gameData['timeout-minutes']).toBeGreaterThan(0)
  })

  // El job deploy acaba al comprobar /api/health: hasta ahí, el pre-deploy de la web ya migró.
  it('despliega game-data solo cuando producción ya sirve el commit, migraciones incluidas', () => {
    const served = stepIndex(runs(/\/api\/health/), 'comprobar que producción sirve el commit')

    expect(served).toBeGreaterThan(webDeploy())
    expect(gameData.needs).toEqual(['release', 'deploy'])
  })

  it('el smoke no espera a game-data: los dos salen a la vez', () => {
    expect(workflow.jobs.smoke.needs).toBe('deploy')
    expect(steps.some(runs(/railway up --service "\$RAILWAY_GAME_DATA_SERVICE"/))).toBe(false)
  })

  it('comprueba que game-data existe en producción antes de tocar la web', () => {
    const preflight = stepIndex(
      runs(/railway service list --environment "\$RAILWAY_ENVIRONMENT" --json/),
      'comprobar que existe game-data en producción',
    )
    expect(steps[preflight].run).toMatch(/RAILWAY_GAME_DATA_SERVICE/)

    const setVariables = stepIndex(runs(/railway variable set/), 'fijar commit y versión')
    expect(preflight).toBeLessThan(setVariables)
    expect(preflight).toBeLessThan(webDeploy())
  })

  // Cada job se puede reejecutar por su cuenta: el que despliega comprueba al dueño él mismo.
  it.each(['deploy', 'game-data'])(
    'el job %s sigue detrás del entorno production y de la comprobación del dueño',
    (name) => {
      const job = workflow.jobs[name]
      expect(job.environment?.name).toBe('production')
      expect(job.steps[0].run).toMatch(/\$OWNER/)
      expect(job.steps[0].run).toMatch(/exit 1/)
      expect(job.steps[0].env?.TRIGGERING_ACTOR).toBe('${{ github.triggering_actor }}')
    },
  )
})

describe('release.yml solo sale de la rama de su versión', () => {
  const check = workflow.jobs.release.steps.find((step) => /GITHUB_REF/.test(step.run ?? ''))
  const runsFrom = (ref: string, version: string) =>
    spawnSync('bash', ['-e', '-c', check?.run ?? 'exit 2'], {
      env: { ...process.env, GITHUB_REF: ref, VERSION: version, GITHUB_OUTPUT: '/dev/null' },
    }).status === 0

  it.each([
    ['refs/heads/main', false],
    ['refs/heads/release/v1.39.0', true],
    ['refs/heads/release/v1.40.0', false],
    ['refs/heads/release/v1.39.0-otra', false],
    ['refs/heads/feat/guia-viva', false],
    ['refs/tags/v1.39.0', false],
  ])('la 1.39.0 desde %s: %s', (ref, allowed) => {
    expect(runsFrom(ref, '1.39.0')).toBe(allowed)
  })

  it('una versión que no es semver no sale ni de su rama', () => {
    expect(runsFrom('refs/heads/release/vv1.39', 'v1.39')).toBe(false)
  })
})

describe('release.yml solo etiqueta lo que pasó las pruebas', () => {
  const release = workflow.jobs.release.steps
  const find = (pattern: RegExp) => release.findIndex((step) => pattern.test(step.run ?? ''))

  it('pasa la puerta antes de crear nada, con la historia que necesita', () => {
    const checkout = release.findIndex((step) => step.uses?.startsWith('actions/checkout@'))
    expect(release[checkout].with?.['fetch-depth']).toBe(50)
    const gate = find(/node scripts\/ci\/release-gate\.ts "\$GITHUB_SHA"/)
    expect(gate).toBeGreaterThan(checkout)
    expect(gate).toBeLessThan(find(/gh release create/))
  })
})

describe('release.yml publica la sección de CHANGELOG.md en las notas del release', () => {
  const release = workflow.jobs.release.steps
  const find = (pattern: RegExp) => release.findIndex((step) => pattern.test(step.run ?? ''))

  it('lee la sección del mismo commit que etiqueta, sin dejar credenciales en el checkout', () => {
    const checkout = release.findIndex((step) => step.uses?.startsWith('actions/checkout@'))
    expect(release[checkout].with?.ref).toBe('${{ github.sha }}')
    expect(release[checkout].with?.['persist-credentials']).toBe(false)
    expect(find(/scripts\/changelog\.ts --notes "\$VERSION"/)).toBeGreaterThan(checkout)
  })

  it('si falta la sección avisa, y el release sale con la lista de PR', () => {
    const notes = release[find(/scripts\/changelog\.ts --notes/)]
    expect(notes.run).toMatch(/::warning/)
    expect(notes.run).not.toMatch(/exit 1/)
  })

  it('las dos formas de crear el release llevan las notas y la lista automática', () => {
    const create = release[find(/gh release create/)].run ?? ''
    expect(find(/gh release create/)).toBeGreaterThan(find(/--notes "\$VERSION"/))
    const calls = create.match(/gh release create[^\n]*\\\n[^\n]*/g) ?? []
    expect(calls).toHaveLength(2)
    for (const call of calls) {
      expect(call).toMatch(/--notes-file "\$NOTES" --generate-notes/)
    }
  })
})
