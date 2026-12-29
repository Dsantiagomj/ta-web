import { afterEach, describe, expect, it, vi } from 'vitest'

import nextConfig from '../../next.config'
import packageJson from '../../package.json'
import { jobsFor } from '../../scripts/ci/ci-scope'
import { panelThemeHints } from '@/lib/site/panel-theme-hints'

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

  // Con Critical-CH, Chrome tira la primera respuesta y pide la página otra vez: una ida y
  // vuelta entera antes de pintar nada. El tema del sistema en la cabecera solo lo lee el panel.
  describe('las cabeceras con las que el panel pregunta el tema del sistema', () => {
    const HINTS = ['Accept-CH', 'Vary', 'Critical-CH']

    it('van solo en /admin: el sitio no paga otra ida y vuelta', async () => {
      const rules = (await nextConfig.headers?.()) ?? []
      const asking = rules.filter((rule) => rule.headers.some(({ key }) => HINTS.includes(key)))
      expect(asking.map((rule) => rule.source)).toEqual(['/admin/:path*'])
      expect(asking[0].headers).toEqual(
        HINTS.map((key) => ({ key, value: 'Sec-CH-Prefers-Color-Scheme' })),
      )
    })

    it('las demás cabeceras quedan donde estaban, también las que Payload ponga en esa regla', async () => {
      const own = {
        source: '/:path*',
        headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }],
      }
      const hint = { key: 'Critical-CH', value: 'Sec-CH-Prefers-Color-Scheme' }
      const other = { key: 'X-Otra', value: 'sí' }
      const { headers } = panelThemeHints({
        headers: async () => [own, { source: '/:path*', headers: [hint, other] }],
      })
      expect(await headers?.()).toEqual([
        own,
        { source: '/:path*', headers: [other] },
        { source: '/admin/:path*', headers: [hint] },
      ])
    })

    it('un Vary con otra cosa no es del panel y se queda', async () => {
      const vary = { source: '/:path*', headers: [{ key: 'Vary', value: 'Accept-Language' }] }
      expect(await panelThemeHints({ headers: async () => [vary] }).headers?.()).toEqual([vary])
    })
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
