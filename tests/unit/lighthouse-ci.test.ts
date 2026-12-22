import { describe, expect, it } from 'vitest'

import lighthouserc from '../../lighthouserc.cjs'
import { lhciEnv } from '../../scripts/lhci-env.ts'
import { seedGuide } from '../e2e/seed/guides.ts'
import { seedAchievement } from '../e2e/seed/achievements.ts'
import { seedDofus } from '../e2e/seed/dofus-guides.ts'
import { seedChecklists } from '../e2e/seed/checklists.ts'

// Los presupuestos de DESIGN.md (Performance budgets) tal como los comprueba
// `pnpm test:lhci`. Si cambia un límite, cambia DESIGN.md en el mismo PR.
// Cada aserción es [nivel, opciones].
type Assertion = unknown[]
type MatrixEntry = {
  matchingUrlPattern?: string
  preset?: string
  assertions: Record<string, Assertion | undefined>
}
type LighthouseCiConfig = {
  collect: { url: string[]; numberOfRuns: number; settings: Record<string, unknown> }
  assert: { assertMatrix: MatrixEntry[]; assertions?: unknown; preset?: string }
  upload: Record<string, unknown>
}
const ci: LighthouseCiConfig = lighthouserc.ci
const { collect, assert } = ci

// Todas las aserciones de la matriz, de todas sus entradas: [auditoría, aserción].
const all = assert.assertMatrix.flatMap((entry) => Object.entries(entry.assertions))
const assertionsFor = (audit: string) =>
  all.filter(([id, assertion]) => id === audit && assertion).map(([, assertion]) => assertion)

describe('lighthouserc.cjs', () => {
  it('mide en móvil con 4G lento y la CPU 4 veces más lenta aplicados de verdad, tres veces por página', () => {
    expect(collect.numberOfRuns).toBe(3)
    expect(collect.settings.preset).toBeUndefined()
    expect(collect.settings.formFactor ?? 'mobile').toBe('mobile')
    // DevTools frena la red y la CPU de verdad; la simulación (Lantern) carga todo el
    // JavaScript del hilo principal a la imagen LCP.
    expect(collect.settings.throttlingMethod).toBe('devtools')
    // Los valores de móvil 4G lento de Lighthouse, ajustados para DevTools.
    expect(collect.settings.throttling).toMatchObject({
      requestLatencyMs: 562.5,
      downloadThroughputKbps: 1474.56,
      uploadThroughputKbps: 675,
      cpuSlowdownMultiplier: 4,
    })
  })

  it('prueba la portada del servidor local', () => {
    expect(collect.url[0]).toMatch(/^http:\/\/localhost:\d+\/$/)
    for (const url of collect.url) expect(new URL(url).origin).toBe(new URL(collect.url[0]).origin)
  })

  it('mide una guía de misión publicada, la que siembra scripts/seed-e2e.ts', () => {
    const paths = collect.url.map((url) => new URL(url).pathname)
    expect(paths).toContain(`/${seedGuide.slug}`)
  })

  it('mide la página del logro que siembra scripts/seed-e2e.ts', () => {
    const paths = collect.url.map((url) => new URL(url).pathname)
    expect(paths).toContain(`/${seedAchievement.slug}`)
  })

  it('mide el índice de las guías de Dofus y la guía de Dofus que siembra scripts/seed-e2e.ts', () => {
    const paths = collect.url.map((url) => new URL(url).pathname)
    expect(paths).toContain('/guias-dofus')
    expect(paths).toContain(`/${seedDofus.ocre.slug}`)
  })

  it('mide la checklist que siembra scripts/seed-e2e.ts', () => {
    const paths = collect.url.map((url) => new URL(url).pathname)
    expect(paths).toContain(`/${seedChecklists.nebuloso.slug}`)
  })

  it('aplica cada entrada de la matriz a todas las páginas, sin presets, salvo el JavaScript', () => {
    expect(assert.assertMatrix.length).toBeGreaterThan(0)
    expect(assert.assertions).toBeUndefined()
    expect(assert.preset).toBeUndefined()
    for (const entry of assert.assertMatrix) {
      expect(entry.preset).toBeUndefined()
      if (entry.matchingUrlPattern) {
        expect(Object.keys(entry.assertions)).toEqual(['resource-summary:script:size'])
      }
    }
  })

  it('falla si la mejor de las tres ejecuciones pasa de 2,5 s de LCP y avisa con la mediana', () => {
    expect(assertionsFor('largest-contentful-paint')).toEqual([
      ['error', { maxNumericValue: 2500, aggregationMethod: 'optimistic' }],
      ['warn', { maxNumericValue: 2500, aggregationMethod: 'median' }],
    ])
  })

  it('falla con la mediana de CLS sobre 0,1', () => {
    expect(assertionsFor('cumulative-layout-shift')).toEqual([
      ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
    ])
  })

  // El presupuesto de JavaScript de cada página: el de la entrada cuyo patrón casa con ella.
  const scriptBudget = (url: string) =>
    assert.assertMatrix
      .filter((entry) => entry.assertions['resource-summary:script:size'])
      .filter(
        (entry) => !entry.matchingUrlPattern || new RegExp(entry.matchingUrlPattern).test(url),
      )
      .map((entry) => entry.assertions['resource-summary:script:size'])

  it('falla con la mediana de JavaScript sobre 155 KB comprimido, y 180 KB en las checklists', () => {
    for (const url of collect.url) {
      const checklist = new URL(url).pathname === `/${seedChecklists.nebuloso.slug}`
      expect(scriptBudget(url)).toEqual([
        ['error', { maxNumericValue: checklist ? 180_000 : 155_000, aggregationMethod: 'median' }],
      ])
    }
  })

  it('falla con imágenes sin tamaño explícito', () => {
    expect(assertionsFor('unsized-images')).toEqual([
      ['error', { minScore: 1, aggregationMethod: 'median' }],
    ])
  })

  it('la entrega de imágenes (anchos responsive, formato) solo avisa', () => {
    expect(assertionsFor('image-delivery-insight')).toEqual([
      ['warn', { minScore: 1, aggregationMethod: 'median' }],
    ])
  })

  it('no exige la puntuación de rendimiento, que varía entre ejecuciones', () => {
    expect(assertionsFor('categories:performance')).toEqual([])
  })

  it('guarda los informes en disco y nunca en el almacenamiento público temporal', () => {
    expect(ci.upload).toEqual({
      target: 'filesystem',
      outputDir: '.lighthouseci/reports',
    })
  })
})

describe('lhciEnv', () => {
  it('sin DATABASE_URL usa su propia base del Postgres embebido', () => {
    const env = lhciEnv({})

    expect(env.DATABASE_URL).toMatch(/127\.0\.0\.1:54329\/ta_web_lhci$/)
    expect(env.DATABASE_URL_DIRECT).toBe(env.DATABASE_URL)
  })

  it('apunta la URL directa a la misma base que DATABASE_URL, nunca a una real del shell', () => {
    const env = lhciEnv({
      DATABASE_URL: 'postgres://ci@localhost/pruebas',
      DATABASE_URL_DIRECT: 'postgres://real:clave@neon/prod',
    })

    expect(env.DATABASE_URL).toBe('postgres://ci@localhost/pruebas')
    expect(env.DATABASE_URL_DIRECT).toBe('postgres://ci@localhost/pruebas')
  })

  it('el origen público es el de la app que mide: producción lo exige', () => {
    expect(lhciEnv({}, 'http://localhost:3200').NEXT_PUBLIC_SITE_URL).toBe('http://localhost:3200')
  })

  it('arranca sin el modo dev y sin R2', () => {
    const env = lhciEnv({ APP_ENV: 'dev', S3_BUCKET: 'real', MEDIA_BASE_URL: 'https://cdn' })

    expect(env.APP_ENV).toBe('')
    expect(env.S3_BUCKET).toBe('')
    expect(env.MEDIA_BASE_URL).toBe('')
    expect(env.PAYLOAD_SECRET).not.toBe('')
  })

  it('sube los archivos a la carpeta de su base, aparte de los de las E2E', () => {
    expect(lhciEnv({}).MEDIA_STATIC_DIR).toBe('media/test/ta_web_lhci')
    expect(lhciEnv({ DATABASE_URL: 'postgres://ci@localhost/pruebas' }).MEDIA_STATIC_DIR).toBe(
      'media/test/pruebas',
    )
  })

  it('sin el worker de Twitch: la portada medida no depende de la red ni de si Torre emite', () => {
    expect(lhciEnv({ TWITCH_LIVE_URL: 'https://real.example/' }).TWITCH_LIVE_URL).toBe('off')
  })

  it('arranca sin Umami aunque el shell tenga sus variables: no se mide ni se cuenta', () => {
    const env = lhciEnv({ UMAMI_HOST: 'https://umami.ejemplo.com', UMAMI_WEBSITE_ID: 'id' })

    expect(env.UMAMI_HOST).toBe('')
    expect(env.UMAMI_WEBSITE_ID).toBe('')
  })

  it('arranca sin anuncios aunque el shell tenga ADS_ENABLED=1: el presupuesto es del JS propio', () => {
    expect(lhciEnv({ ADS_ENABLED: '1' }).ADS_ENABLED).toBe('')
  })
})

describe('lighthouserc.cjs: el puerto (LHCI_PORT)', () => {
  const { baseUrlFor } = lighthouserc

  it('sin LHCI_PORT mide en el puerto 3110', () => {
    expect(baseUrlFor({})).toBe('http://localhost:3110')
    expect(baseUrlFor({ LHCI_PORT: ' ' })).toBe('http://localhost:3110')
  })

  it('LHCI_PORT cambia el puerto, para que dos copias del repo midan a la vez', () => {
    expect(baseUrlFor({ LHCI_PORT: '3245' })).toBe('http://localhost:3245')
  })

  it('rechaza un puerto que no es un número', () => {
    expect(() => baseUrlFor({ LHCI_PORT: '32a' })).toThrow(/LHCI_PORT/)
    expect(() => baseUrlFor({ LHCI_PORT: '70000' })).toThrow(/LHCI_PORT/)
  })
})

describe('lighthouserc.cjs por partes (LHCI_SHARD)', () => {
  const { pagesForShard, pages: PAGES } = lighthouserc
  const pages = ['/', '/a', '/b', '/c', '/d', '/e']
  const shards = (list: string[], total: number) =>
    Array.from({ length: total }, (_, i) => pagesForShard(list, `${i + 1}/${total}`))

  it('sin LHCI_SHARD mide todas las páginas', () => {
    expect(pagesForShard(pages, undefined)).toEqual(pages)
    expect(pagesForShard(pages, '')).toEqual(pages)
  })

  it('reparte las páginas en partes seguidas que juntas las cubren todas una vez', () => {
    expect(pagesForShard(pages, '1/2')).toEqual(['/', '/a', '/b'])
    expect(pagesForShard(pages, '2/2')).toEqual(['/c', '/d', '/e'])
    for (const total of [1, 2, 3, 4, 5, 6]) expect(shards(pages, total).flat()).toEqual(pages)
  })

  it('reparte por igual: ninguna parte queda vacía mientras haya páginas para todas', () => {
    for (const total of [1, 2, 3, 4, 5, 6]) {
      const sizes = shards(pages, total).map((shard) => shard.length)
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1)
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    }
    expect(pagesForShard(pages, '4/4')).not.toEqual([])
  })

  it('con un número impar de páginas, la primera parte lleva la de más', () => {
    const seven = [...pages, '/f']
    expect(pagesForShard(seven, '1/2')).toEqual(['/', '/a', '/b', '/c'])
    expect(pagesForShard(seven, '2/2')).toEqual(['/d', '/e', '/f'])
  })

  it('falla con un mensaje claro si hay más partes que páginas', () => {
    expect(() => pagesForShard(pages, '1/7')).toThrow(/LHCI_SHARD.*7 partes.*6 páginas/)
  })

  it.each(['0/2', '3/2', '1', 'a/b', '1/0'])('rechaza una parte mal escrita: %s', (shard) => {
    expect(() => pagesForShard(pages, shard)).toThrow(/LHCI_SHARD/)
  })

  it('las dos partes de CI juntas miden todas las páginas de la configuración', () => {
    expect(PAGES.length).toBeGreaterThanOrEqual(2)
    expect(shards(PAGES, 2).flat()).toEqual(PAGES)
    for (const shard of shards(PAGES, 2)) expect(shard.length).toBeGreaterThan(0)
  })
})
