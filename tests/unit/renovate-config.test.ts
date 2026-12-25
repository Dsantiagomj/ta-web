import { readFileSync } from 'node:fs'
import { matchesGlob } from 'node:path'

import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

type Rule = {
  matchPackageNames?: string[]
  matchUpdateTypes?: string[]
  dependencyDashboardApproval?: boolean
  automerge?: boolean
}

const config = JSON.parse(readFileSync('renovate.json', 'utf8')) as {
  automerge: boolean
  packageRules: Rule[]
}
const packages = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}
const { patchedDependencies } = load(readFileSync('pnpm-workspace.yaml', 'utf8')) as {
  patchedDependencies: Record<string, string>
}

/** Si Renovate solo abre el PR de este paquete cuando alguien lo marca en su panel. */
function isManual(name: string): boolean {
  return config.packageRules.some(
    (rule) =>
      rule.dependencyDashboardApproval === true &&
      rule.matchPackageNames?.some((pattern) => matchesGlob(name, pattern)),
  )
}

describe('renovate.json', () => {
  it('nunca une nada solo', () => {
    expect(config.automerge).toBe(false)
    expect(config.packageRules.filter((rule) => rule.automerge)).toEqual([])
  })

  it('una versión mayor se pide a mano, sea de npm o de una acción de GitHub', () => {
    expect(config.packageRules).toContainEqual({
      description: expect.any(String),
      matchUpdateTypes: ['major'],
      dependencyDashboardApproval: true,
    })
  })

  it('Next, Payload, Better Auth y Postgres se suben a mano', () => {
    const names = Object.keys({ ...packages.dependencies, ...packages.devDependencies }).filter(
      (name) =>
        /^(next|eslint-config-next|payload|better-auth|embedded-postgres)$|^@payloadcms\//.test(
          name,
        ),
    )

    expect(names.length).toBeGreaterThan(4)
    expect([...names, 'postgres'].filter((name) => !isManual(name))).toEqual([])
  })

  // Un parche propio no aplica sobre otra versión: ese PR fallaría siempre al instalar.
  it('todo paquete con parche propio se sube a mano', () => {
    const patched = Object.keys(patchedDependencies).map((key) => key.replace(/(?<!^)@[^@]+$/, ''))

    expect(patched.length).toBeGreaterThan(0)
    expect(patched.filter((name) => !isManual(name))).toEqual([])
  })
})
