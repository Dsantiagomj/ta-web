import { describe, expect, it } from 'vitest'

import { assertSafeBoot } from '@/lib/site/boot-checks'

// Lo que impide arrancar el proceso: una variable perdida que deja en silencio una defensa.

const SITE = 'https://www.torrentearcano.com'
const PANEL = 'https://panel.torrentearcano.com'
const production = { NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: SITE }

describe('assertSafeBoot: anuncios sin el panel en su host', () => {
  it('en producción, con ADS_ENABLED=1 y sin PANEL_URL, no arranca', () => {
    for (const PANEL_URL of [undefined, '', '  ']) {
      expect(() => assertSafeBoot({ ...production, ADS_ENABLED: '1', PANEL_URL })).toThrow(
        /PANEL_URL/,
      )
    }
  })

  it('tampoco con PANEL_URL igual al origen del sitio: no hay panel aparte', () => {
    expect(() => assertSafeBoot({ ...production, ADS_ENABLED: '1', PANEL_URL: SITE })).toThrow(
      /PANEL_URL/,
    )
  })

  it('con el panel en su host, arranca', () => {
    expect(() =>
      assertSafeBoot({ ...production, ADS_ENABLED: '1', PANEL_URL: PANEL }),
    ).not.toThrow()
  })

  it('sin anuncios, arranca sin PANEL_URL (E2E, budgets y cualquier producción sin anuncios)', () => {
    for (const ADS_ENABLED of [undefined, '', '0', 'true']) {
      expect(
        () => assertSafeBoot({ ...production, ADS_ENABLED }),
        String(ADS_ENABLED),
      ).not.toThrow()
    }
  })

  it('en el entorno dev, donde los anuncios nunca se encienden, arranca', () => {
    expect(() => assertSafeBoot({ ...production, ADS_ENABLED: '1', APP_ENV: 'dev' })).not.toThrow()
    expect(() =>
      assertSafeBoot({ ...production, ADS_ENABLED: '1', RAILWAY_ENVIRONMENT_NAME: 'dev' }),
    ).not.toThrow()
  })

  it('fuera de producción (local, pruebas), arranca', () => {
    expect(() =>
      assertSafeBoot({ NODE_ENV: 'development', NEXT_PUBLIC_SITE_URL: SITE, ADS_ENABLED: '1' }),
    ).not.toThrow()
  })
})
