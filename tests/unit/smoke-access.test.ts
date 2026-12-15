import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

import { accessHeaders, isAppRequest, withoutAccessSecret } from '../e2e/cloudflare-access'

// Cloudflare Access protege /admin en producción (SEC-1). El smoke de producción entra con
// un service token: las cabeceras CF-Access-Client-Id y CF-Access-Client-Secret, solo hacia
// el propio sitio, nunca hacia terceros.

describe('accessHeaders', () => {
  it('sin variables no manda nada: dev y local no tienen Access', () => {
    expect(accessHeaders({})).toBeUndefined()
    expect(
      accessHeaders({ SMOKE_CF_ACCESS_CLIENT_ID: ' ', SMOKE_CF_ACCESS_CLIENT_SECRET: '' }),
    ).toBeUndefined()
  })

  it('con las dos variables devuelve las cabeceras del service token', () => {
    expect(
      accessHeaders({
        SMOKE_CF_ACCESS_CLIENT_ID: ' id.access ',
        SMOKE_CF_ACCESS_CLIENT_SECRET: 'secreto',
      }),
    ).toEqual({ 'CF-Access-Client-Id': 'id.access', 'CF-Access-Client-Secret': 'secreto' })
  })

  it('con una sola variable falla y dice cuál falta, sin mostrar el valor', () => {
    expect(() => accessHeaders({ SMOKE_CF_ACCESS_CLIENT_ID: 'id.access' })).toThrow(
      /SMOKE_CF_ACCESS_CLIENT_SECRET/,
    )
    expect(() => accessHeaders({ SMOKE_CF_ACCESS_CLIENT_SECRET: 'secreto' })).toThrow(
      /SMOKE_CF_ACCESS_CLIENT_ID/,
    )
    expect(() => accessHeaders({ SMOKE_CF_ACCESS_CLIENT_SECRET: 'secreto' })).not.toThrow(/secreto/)
  })
})

describe('isAppRequest', () => {
  const base = 'https://torrentearcano.com'

  it('acepta las peticiones al propio sitio', () => {
    expect(isAppRequest(new URL('https://torrentearcano.com/admin'), base)).toBe(true)
    expect(isAppRequest(new URL('https://torrentearcano.com/api/users/me'), base)).toBe(true)
  })

  it('rechaza otros orígenes, también subdominios y http', () => {
    for (const url of [
      'https://media.torrentearcano.com/x.png',
      'http://torrentearcano.com/admin',
      'https://torrentearcano.com.evil.io/admin',
      'https://fonts.gstatic.com/x.woff2',
    ]) {
      expect(isAppRequest(new URL(url), base), url).toBe(false)
    }
  })
})

type Step = { run?: string; env?: Record<string, string> }
type Smoke = {
  on: { workflow_call: { secrets?: Record<string, { required?: boolean }> } }
  jobs: { smoke: { steps: Step[] } }
}
type Release = {
  jobs: { smoke: { uses: string; with?: Record<string, string>; secrets?: Record<string, string> } }
}

function workflow<T>(name: string): T {
  return load(readFileSync(path.join(process.cwd(), '.github/workflows', name), 'utf8')) as T
}

// Playwright añade a un error de red su «Call log», con las cabeceras de la petición: el
// secreto acabaría en el informe que CI sube si el smoke falla.
describe('withoutAccessSecret', () => {
  const headers = { 'CF-Access-Client-Id': 'id-123.access', 'CF-Access-Client-Secret': 's3cr3t' }

  it('devuelve lo que devuelve la petición', async () => {
    await expect(withoutAccessSecret(async () => 'ok', headers)).resolves.toBe('ok')
  })

  it('un error sale sin el id ni el secreto, con el resto del mensaje', async () => {
    const failing = async () => {
      throw new Error(
        'net::ERR_TIMED_OUT\n  cf-access-client-secret: s3cr3t\n  cf-access-client-id: id-123.access',
      )
    }
    const error = await withoutAccessSecret(failing, headers).catch((caught: Error) => caught)

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('net::ERR_TIMED_OUT')
    expect(error.message).not.toContain('s3cr3t')
    expect(error.message).not.toContain('id-123.access')
    expect(String(error.stack)).not.toContain('s3cr3t')
    expect(error.cause).toBeUndefined()
  })

  it('sin token, el error sale tal cual', async () => {
    const original = new Error('boom')
    await expect(
      withoutAccessSecret(async () => {
        throw original
      }, undefined),
    ).rejects.toBe(original)
  })
})

describe('los workflows pasan el service token al smoke', () => {
  const smoke = workflow<Smoke>('smoke.yml')
  const release = workflow<Release>('release.yml')

  it('smoke.yml acepta el token como secretos opcionales y lo pone en el entorno de las pruebas', () => {
    expect(smoke.on.workflow_call.secrets).toEqual({
      cf_access_client_id: expect.objectContaining({ required: false }),
      cf_access_client_secret: expect.objectContaining({ required: false }),
    })
    const step = smoke.jobs.smoke.steps.find((s) => s.run === 'pnpm test:smoke')
    expect(step?.env).toMatchObject({
      SMOKE_PANEL_URL: expect.stringContaining('inputs.panel_url'),
      SMOKE_CF_ACCESS_CLIENT_ID: expect.stringContaining('secrets.cf_access_client_id'),
      SMOKE_CF_ACCESS_CLIENT_SECRET: expect.stringContaining('secrets.cf_access_client_secret'),
    })
  })

  it('release.yml pasa al smoke de producción la URL del panel, que tiene su propio host', () => {
    expect(release.jobs.smoke.with).toMatchObject({
      panel_url: '${{ needs.deploy.outputs.panel_url }}',
    })
  })

  it('release.yml pasa los secretos del repositorio al smoke de producción', () => {
    expect(release.jobs.smoke.uses).toBe('./.github/workflows/smoke.yml')
    expect(release.jobs.smoke.secrets).toEqual({
      cf_access_client_id: '${{ secrets.SMOKE_CF_ACCESS_CLIENT_ID }}',
      cf_access_client_secret: '${{ secrets.SMOKE_CF_ACCESS_CLIENT_SECRET }}',
    })
  })
})

describe('el smoke con el token no guarda trazas', () => {
  const dir = path.join(process.cwd(), 'tests/e2e')
  const specs = readdirSync(dir)
    .filter((name) => name.endsWith('.spec.ts'))
    .map((name) => ({ name, source: readFileSync(path.join(dir, name), 'utf8') }))
  const users = specs.filter(({ source }) =>
    /sendAccessToken\(page, \w+\)|accessHeaders\(\)/.test(source),
  )

  it('solo smoke-acceso.spec.ts usa el token, y apaga la traza arriba del todo', () => {
    expect(users.map(({ name }) => name)).toEqual(['smoke-acceso.spec.ts'])
    for (const { source } of users) expect(source).toMatch(/^test\.use\(\{ trace: 'off' \}\)$/m)
  })

  // Con Access delante, /admin pide sus scripts mientras el test termina: una petición a
  // medias dentro del manejador rompe la ejecución («route.fetch: Test ended»).
  it('quien llama a sendAccessToken quita sus rutas antes de terminar', () => {
    for (const { name, source } of users.filter(({ source }) =>
      /sendAccessToken\(page, \w+\)/.test(source),
    )) {
      expect(source, name).toContain("page.unrouteAll({ behavior: 'ignoreErrors' })")
    }
  })

  // El panel está detrás de Access: sin el token, la petición recibe la redirección de Access
  // y no las cabeceras de la app. Su comprobación vive con el token, sin traza.
  it('cada petición con el token pasa por withoutAccessSecret', () => {
    const helper = readFileSync(path.join(dir, 'cloudflare-access.ts'), 'utf8')
    const fetches = helper.match(/route\.fetch\(/g) ?? []
    const wrapped = helper.match(/withoutAccessSecret\(\s*\(\) => route\.fetch\(/g) ?? []
    expect(fetches.length).toBeGreaterThan(0)
    expect(wrapped).toHaveLength(fetches.length)
    for (const { name, source } of users) {
      const gets = source.match(/request\.get\(/g) ?? []
      const safe = source.match(/withoutAccessSecret\(\(\) =>\s*request\.get\(/g) ?? []
      expect(safe, name).toHaveLength(gets.length)
    }
  })

  it('las cabeceras de seguridad del panel se miran con el token', () => {
    const smoke = specs.find(({ name }) => name === 'smoke.spec.ts')
    // La lista de rutas de la prueba de cabeceras de smoke.spec.ts ya no lleva el panel.
    expect(smoke?.source).not.toMatch(/\[[^\]]*'\/admin\/login'[^\]]*\]/)
    expect(users[0]?.source).toContain("'/admin/login'")
  })
})
