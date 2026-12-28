import { afterEach, describe, expect, it, vi } from 'vitest'

import nextConfig from '../../next.config'
import packageJson from '../../package.json'
import { jobsFor } from '../../scripts/ci/ci-scope'

describe('next.config', () => {
  it('no añade a las páginas las metas de traza de Sentry: no hay SDK de navegador', () => {
    expect(nextConfig.experimental?.clientTraceMetadata).toBeUndefined()
  })

  it('el panel puede guardar documentos de más de 1 MB: las checklists largas lo superan', () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe('10mb')
  })

  // Lo escrito en disco cuenta como memoria del contenedor (docs/agents/nextjs.md, Page storage).
  // Que no se escribe de verdad lo mira tests/e2e/cache-paginas.spec.ts.
  it('las páginas guardadas y la caché de datos viven en memoria, comprimidas y con un tope', async () => {
    expect(nextConfig.experimental?.isrFlushToDisk).toBe(false)
    const handler = (await import(nextConfig.cacheHandler!)) as { default: { name: string } }
    expect(handler.default.name).toBe('CompressedCache')
    // El sitio entero comprimido, con margen, y lejos de lo que pesa el proceso.
    const limit = nextConfig.cacheMaxMemorySize ?? 0
    expect(limit).toBeGreaterThanOrEqual(128 * 1024 * 1024)
    expect(limit).toBeLessThanOrEqual(256 * 1024 * 1024)
  })

  // El job Tipos del CI es obligatorio y mira lo mismo (next typegen y tsc). Repetirlo en el
  // build de Railway sumaba 80 segundos a cada release.
  describe('los tipos en el build', () => {
    const ignores = async (env: Record<string, string>) => {
      vi.resetModules()
      for (const name of ['RAILWAY_ENVIRONMENT_NAME', 'GITHUB_ACTIONS']) {
        vi.stubEnv(name, env[name] ?? '')
      }
      const { default: config } = await import('../../next.config')
      return config.typescript?.ignoreBuildErrors
    }
    afterEach(() => {
      vi.unstubAllEnvs()
      vi.resetModules()
    })

    it.each([[{ RAILWAY_ENVIRONMENT_NAME: 'production' }], [{ GITHUB_ACTIONS: 'true' }]])(
      'no se repiten donde el job Tipos ya los comprobó: %j',
      async (env) => {
        expect(await ignores(env)).toBe(true)
      },
    )

    it('un build local los comprueba: ahí nadie lo hizo antes', async () => {
      expect(await ignores({})).toBe(false)
    })

    it('el job Tipos corre en todo cambio que compila el sitio, con las rutas generadas', () => {
      expect(jobsFor('full')).toContain('typecheck')
      expect(packageJson.scripts.typecheck).toBe('next typegen && tsc --noEmit')
    })
  })
})
