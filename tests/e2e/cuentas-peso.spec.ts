import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { scriptKb } from './fixtures/peso'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// Lo que pesa una página con sesión (DESIGN.md, Performance budgets): Lighthouse no tiene cuenta, así
// que sus límites no ven lo que baja el botón de cuenta. Estos van justo por encima de lo medido, para
// que algo que solo hace falta al pulsar un botón no vuelva a viajar en cada visita.

const PAGES = [
  { name: 'la portada', path: '/', free: 177, premium: 183 },
  { name: 'una guía', path: `/${seedGuide.slug}`, free: 190, premium: 207 },
  {
    name: 'una checklist',
    path: `/${seedChecklists.nebuloso.slug}`,
    free: 215,
    premium: 225,
  },
]

for (const plan of ['free', 'premium'] as const) {
  test(`el JavaScript de una página con sesión, ${plan === 'free' ? 'gratis' : 'Premium'}, no pasa de su límite`, async ({
    playwright,
    browser,
  }) => {
    const { context, page, email } = await signedInBrowser(playwright, browser, {
      serviceWorkers: 'block',
    })
    if (plan === 'premium') await grantPremium(email)
    for (const { name, path, ...limits } of PAGES) {
      // Lo último que llega solo es el canal en vivo, segundos después de cargar.
      const live = page.waitForRequest('**/api/en-vivo')
      await page.goto('about:blank')
      await page.goto(path, { waitUntil: 'networkidle' })
      await expect(page.locator('.acct-btn')).toBeVisible()
      await live
      const kb = await scriptKb(page)
      // Si la medida se quedara sin nada que contar, el límite pasaría siempre.
      expect.soft(kb, name).toBeGreaterThan(150)
      expect.soft(kb, name).toBeLessThanOrEqual(limits[plan])
    }
    await context.close()
  })
}
