import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import config from '../../playwright.config'

// Payload bloquea el documento que una cuenta tiene abierto. Dos archivos de pruebas que
// abren el mismo documento del panel con cuentas distintas, a la vez en dos workers, se
// encuentran «Documento bloqueado» y fallan por tiempo (panel.spec.ts y panel-papeles.spec.ts
// abren la misma checklist y la misma guía). Los que abren documentos del panel van en un
// proyecto que corre uno detrás de otro.

const e2e = 'tests/e2e'
const opensPanelDocuments = readdirSync(e2e)
  .filter((file) => file.endsWith('.spec.ts'))
  .filter((file) => readFileSync(join(e2e, file), 'utf8').includes('/admin/collections/'))

const projectsOf = (file: string) =>
  (config.projects ?? []).filter((project) => {
    const matches = (pattern: unknown) =>
      [pattern ?? []].flat().some((p) => (p instanceof RegExp ? p.test(file) : p === file))
    return (
      (project.testMatch === undefined || matches(project.testMatch)) &&
      !matches(project.testIgnore)
    )
  })

describe('proyectos de Playwright', () => {
  it('hay archivos que abren documentos del panel', () => {
    expect(opensPanelDocuments).toContain('panel.spec.ts')
    expect(opensPanelDocuments).toContain('panel-papeles.spec.ts')
  })

  it.each(opensPanelDocuments)('%s corre en un solo proyecto, de uno en uno', (file) => {
    const projects = projectsOf(file)
    expect(projects.map((project) => project.name)).toHaveLength(1)
    expect(projects[0]!.workers).toBe(1)
  })

  it('el resto sigue en paralelo', () => {
    expect(projectsOf('movimiento.spec.ts').map((project) => project.workers)).toEqual([undefined])
  })
})

// Cada inicio de sesión reescribe las sesiones de su cuenta: dos a la vez con la misma se las
// borran entre sí, y una de las pruebas se queda sin sesión a medias. Los archivos del proyecto
// `panel` van de uno en uno y pueden repetir cuenta; cualquier otro corre a la vez que el resto.
describe('las cuentas del panel en las pruebas', () => {
  const ACCOUNT = /\bE2E_(?:PANEL_USER(?:_\d+)?|EDITOR_USER)\b/g
  const specs = readdirSync(e2e)
    .filter((file) => file.endsWith('.spec.ts'))
    .map((file) => {
      const source = readFileSync(join(e2e, file), 'utf8')
      const accounts = new Set(source.match(ACCOUNT))
      // Sin cuenta, logInPanel entra con la segunda (panel-helpers.ts).
      if (/logInPanel\(\w+\)/.test(source)) accounts.add('E2E_PANEL_USER_2')
      return { file, accounts, oneByOne: projectsOf(file).some(({ workers }) => workers === 1) }
    })
    .filter(({ accounts }) => accounts.size > 0)

  it.each(specs.filter(({ oneByOne }) => !oneByOne))(
    'nadie más entra con la cuenta de $file',
    ({ file, accounts }) => {
      const shared = specs.filter(
        (other) => other.file !== file && [...other.accounts].some((name) => accounts.has(name)),
      )
      expect(shared.map((other) => other.file)).toEqual([])
    },
  )
})

// El smoke (`pnpm test:smoke`) corre las pruebas @smoke de todos los proyectos contra la URL
// desplegada y no arranca ningún servidor local. Un proyecto que fijara su propio localhost
// fallaría con ECONNREFUSED en cada despliegue (le pasó a smoke-cache-cuentas.spec.ts en v1.14.0).
describe('proyectos de Playwright en el smoke', () => {
  it('todos los proyectos apuntan a SMOKE_BASE_URL', async () => {
    vi.stubEnv('SMOKE_BASE_URL', 'https://smoke.example')
    vi.resetModules()
    try {
      const { default: smoke } = await import('../../playwright.config')
      const urls = (smoke.projects ?? []).map((project) => ({
        name: project.name,
        baseURL: project.use?.baseURL ?? smoke.use?.baseURL,
      }))
      expect(urls.length).toBeGreaterThan(0)
      for (const url of urls)
        expect(url).toEqual({ name: url.name, baseURL: 'https://smoke.example' })
      expect(smoke.webServer).toEqual([])
    } finally {
      vi.unstubAllEnvs()
      vi.resetModules()
    }
  })
})
