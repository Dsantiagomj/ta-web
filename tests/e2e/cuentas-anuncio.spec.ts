import { expect, test, type Locator, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { hydrated } from './fixtures/hydrated'
import { farFromFooter } from './fixtures/kofi'
import { seedChecklists } from './seed/checklists'
import { seedGuide, sharedDungeonGuide } from './seed/guides'
import { seedDofus } from './seed/dofus-guides'

// El anuncio fijo de abajo (UX-18 de la auditoría de UI, audits/ui-audit-backlog.md en ta-web-private). En E2E los anuncios
// están apagados y un navegador sin cabeza no recibe ninguno, así que se hace lo que hace
// adsScript() (src/lib/ads/ads.ts) cuando AdSense pega su anuncio abajo: escribir su alto en
// `--ads-bottom`. Encima va una caja fija de ese alto donde iría el anuncio. Nada fijo de la
// página puede quedar debajo de ella: el Ko-fi, los avisos («Copiado», «… hecha» con
// «Deshacer») y la hoja del grupo.

const PHONE = { width: 390, height: 844 }
const AD = 100
/** Donde empieza el anuncio: lo de la página tiene que acabar antes. */
const AD_TOP = PHONE.height - AD

/**
 * Pone el anuncio fijo de abajo como lo pondría adsScript(), que corre después de `load`. Espera
 * a la hidratación: antes, React quitaría `--ads-bottom` de <html> y la caja del anuncio.
 */
async function anchorAd(page: Page) {
  await hydrated(page)
  await page.evaluate((height) => {
    document.documentElement.style.setProperty('--ads-bottom', `${height}px`)
    const ad = document.createElement('div')
    ad.dataset.fakeAnchor = ''
    ad.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${height}px;pointer-events:none`
    document.body.append(ad)
  }, AD)
}

/** El elemento se ve y acaba por encima del anuncio. */
async function expectAboveAd(locator: Locator, what: string) {
  await expect(locator, what).toBeVisible()
  // Los avisos suben con una animación: se mide donde acaban.
  await expect
    .poll(
      async () => {
        const box = (await locator.boundingBox())!
        return Math.round(box.y + box.height)
      },
      { message: `${what} queda por encima del anuncio` },
    )
    .toBeLessThanOrEqual(AD_TOP)
}

test.use({ viewport: PHONE })

test('en una guía de misión, el Ko-fi y «Copiado» quedan por encima del anuncio', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(`/${seedGuide.slug}`)
  await anchorAd(page)
  await farFromFooter(page)
  await expectAboveAd(page.locator('.kofi-fab'), 'el Ko-fi')

  await page
    .locator('p', { hasText: seedGuide.startLine })
    .getByRole('button', { name: '[7,-19], copiar /travel 7,-19' })
    .click()
  const toast = page.getByRole('status').filter({ hasText: 'Copiado: /travel 7,-19' })
  await expectAboveAd(toast, '«Copiado»')
})

test('en una checklist, el aviso de «… hecha» con «Deshacer» queda por encima del anuncio', async ({
  page,
}) => {
  await page.goto(`/${seedChecklists.nebuloso.slug}`)
  await anchorAd(page)
  await page.locator('.ck-rows [data-pick="1"]').click()
  await page
    .locator('article#paso-1 .ck-q', {
      has: page.locator('.ck-q__t', { hasText: seedGuide.title }),
    })
    .locator('[data-q-hit]')
    .click()
  const toast = page.locator('.toast[data-visible]')
  await expect(toast).toContainText(`«${seedGuide.title}» hecha`)
  await expect(toast.getByRole('button', { name: 'Deshacer' })).toBeVisible()
  await expectAboveAd(toast, 'el aviso de la checklist')
})

test('en la hoja de un paso, el aviso no tapa la barra de «Marcar paso»', async ({ page }) => {
  await page.goto(`/${seedChecklists.nebuloso.slug}`)
  await hydrated(page)
  await page.locator('.ck-rows [data-pick="1"]').click()
  await page.locator('article#paso-1 [data-q-hit]').first().click()
  const toast = page.locator('.ck-sheet .toast[data-visible]')
  await expect(toast).toBeVisible()
  // Va en la capa superior, encima del diálogo y de cualquier z-index.
  expect(await toast.evaluate((el) => el.matches(':popover-open'))).toBe(true)
  const bar = (await page.locator('.ck-sheet .ck-foot').boundingBox())!
  const box = (await toast.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
})

test('con Premium, el aviso del planificador y la hoja del grupo quedan por encima del anuncio', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)

  // Planificador: marcar una misión de la ruta avisa con «Deshacer».
  await page.goto(`/planificador?dofus=${seedDofus.ocre.slug}`)
  const plan = page.getByRole('region', { name: 'Tu ruta' })
  await expect(plan).toContainText('3 misiones en 2 paradas')
  await anchorAd(page)
  const mark = plan.getByRole('button', { name: `Marcar «${sharedDungeonGuide.title}» como hecha` })
  await mark.click()
  const toast = page.getByRole('status').filter({ hasText: sharedDungeonGuide.title })
  await expect(toast).toContainText('hecha')
  await expect(toast.getByRole('button', { name: 'Deshacer' })).toBeVisible()
  await expectAboveAd(toast, 'el aviso del planificador')

  // Checklist en grupo: la hoja de abajo del panel del grupo.
  await page.goto(`/${seedChecklists.nebuloso.slug}`)
  await anchorAd(page)
  await page.locator('[data-gr-btn]').click()
  const panel = page.locator('.gr-panel')
  await expect(panel).toContainText('Hacer esta checklist en grupo')
  await expectAboveAd(panel, 'la hoja del grupo')
  await context.close()
})
