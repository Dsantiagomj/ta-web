import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import config from '../../playwright.config'

// Las pruebas de cuentas (tests/e2e/cuentas-*.spec.ts) necesitan MEMBERS_ENABLED=1, y el resto de
// la suite espera las cuentas apagadas (/api/me es un 404 en cache-paginas.spec.ts): cada
// archivo de cuentas corre en un solo proyecto, el suyo, y ningún otro lo toca.
const cuentas = readdirSync('tests/e2e').filter((file) => /^cuentas-.*\.spec\.ts$/.test(file))

const projectsOf = (file: string) =>
  (config.projects ?? []).filter((project) => {
    const matches = (pattern: unknown) =>
      [pattern ?? []].flat().some((p) => (p instanceof RegExp ? p.test(file) : p === file))
    return (
      (project.testMatch === undefined || matches(project.testMatch)) &&
      !matches(project.testIgnore)
    )
  })

describe('proyecto de cuentas de Playwright', () => {
  it('hay archivos de cuentas', () => {
    expect(cuentas.length).toBeGreaterThan(0)
  })

  it.each(cuentas)('%s corre solo en el proyecto cuentas', (file) => {
    expect(projectsOf(file).map((project) => project.name)).toEqual(['cuentas'])
  })

  it('el resto de archivos nunca corre en el proyecto cuentas', () => {
    expect(projectsOf('inicio.spec.ts').map((project) => project.name)).not.toContain('cuentas')
    expect(projectsOf('cache-paginas.spec.ts').map((project) => project.name)).toEqual(['chromium'])
  })

  it('el servidor de cuentas es el único con MEMBERS_ENABLED=1 y usa el buzón en carpeta', () => {
    const servers = [config.webServer ?? []].flat()
    const withMembers = servers.filter((s) => s.env?.MEMBERS_ENABLED === '1')
    expect(withMembers).toHaveLength(1)
    expect(withMembers[0]!.env).toMatchObject({
      E2E_OUTBOX_ALLOWED: '1',
      TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
    })
    expect(withMembers[0]!.env?.MEMBER_EMAIL_OUTBOX).toBeTruthy()
  })
})
