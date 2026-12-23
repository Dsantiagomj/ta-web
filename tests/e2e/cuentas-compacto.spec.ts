import { expect, test, type Page } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { farFromFooter } from './fixtures/kofi'
import { seedGuide } from './seed/guides'

// El modo compacto (PREM-2, DESIGN.md, Compact mode) contra el servidor con las cuentas
// encendidas. /compacto/<slug> decide en el servidor: con Premium, la guía compacta; sin él, el
// candado, y la guía no viaja ni en el HTML ni en el RSC (cuentas-premium S2).
const COMPACT = `/compacto/${seedGuide.slug}`

// Lo que solo está en la guía: el texto de dos pasos, el consejo de Torre, la entrada, el
// cierre y una captura (su texto alternativo).
const STEP_3 = 'Una vez terminado el combate, vuelve a hablar con cualquiera de las anutrof'
const GUIDE_ONLY = [
  STEP_3,
  'Sal de la mina por cualquiera de sus dos salidas',
  seedGuide.tips,
  seedGuide.outro,
  seedGuide.intro,
  seedGuide.image.alt,
]

const lock = (page: Page) => page.getByRole('region', { name: 'El modo compacto es de Premium' })

// La guía completa ya no ofrece el modo compacto (guia-propuesta-d, S2): la página sigue
// existiendo y se prueba aquí, pero nada de la web lleva a ella.
test('la guía completa no enseña el selector ni enlaza al modo compacto', async ({ page }) => {
  await page.goto(`${ORIGIN}/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await expect(page.getByRole('navigation', { name: 'Vista de la guía' })).toHaveCount(0)
  await expect(page.locator('a[href^="/compacto"]')).toHaveCount(0)
})

test('sin cuenta: el candado, sin la guía, por petición y sin indexar', async ({ page }) => {
  const response = await page.goto(`${ORIGIN}${COMPACT}`)
  expect(response!.status()).toBe(200)
  expect(response!.headers()['cache-control']).toMatch(/private/)
  expect(response!.headers()['cache-control']).toMatch(/no-store/)
  // El HTML lleva también el RSC de la página: nada de la guía en ninguno de los dos.
  const body = await response!.text()
  for (const text of GUIDE_ONLY) expect(body).not.toContain(text)

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await expect(lock(page)).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    new RegExp(`/${seedGuide.slug}$`),
  )
  await expect(lock(page).getByRole('link', { name: 'Ver Premium' })).toHaveAttribute(
    'href',
    '/premium',
  )
  await expect(lock(page).getByRole('link', { name: 'Ver la guía completa' })).toHaveAttribute(
    'href',
    `/${seedGuide.slug}`,
  )
  await expect(lock(page).getByRole('link', { name: 'Entra con tu cuenta' })).toHaveAttribute(
    'href',
    `/entrar?next=${encodeURIComponent(COMPACT)}`,
  )
})

test('con cuenta gratis: el mismo candado, sin «Entra con tu cuenta»', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  const response = await page.goto(COMPACT)
  const body = await response!.text()
  for (const text of GUIDE_ONLY) expect(body).not.toContain(text)
  await expect(lock(page)).toBeVisible()
  await expect(lock(page).getByRole('link', { name: 'Entra con tu cuenta' })).toHaveCount(0)
  await context.close()
})

test('con Premium: la guía compacta, sin fondo ni render, con las capturas plegadas', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const response = await page.goto(COMPACT)
  // El control de las pruebas del candado: con Premium, todo eso sí está.
  const body = await response!.text()
  for (const text of GUIDE_ONLY) expect(body).toContain(text)

  await expect(lock(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await expect(page.getByText(STEP_3)).toBeVisible()
  const views = page.getByRole('navigation', { name: 'Vista de la guía' })
  await expect(views.getByRole('link', { name: /^Modo compacto/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  // Sin el paisaje de la zona, el render del PNJ ni la fecha.
  await expect(page.locator('.zone-bg')).toHaveCount(0)
  await expect(page.locator('.qhead .giver')).toHaveCount(0)
  await expect(page.getByText(seedGuide.updated)).toHaveCount(0)

  // Cada grupo de capturas, cerrado; «Ver capturas» abre el suyo.
  const folds = page.locator('details[data-shots]')
  const count = await folds.count()
  expect(count).toBeGreaterThan(1)
  for (let i = 0; i < count; i++) await expect(folds.nth(i)).not.toHaveAttribute('open')
  await expect(folds.first().locator('img').first()).toBeHidden()
  await folds.first().getByText('Ver capturas').click()
  await expect(folds.first()).toHaveAttribute('open', '')
  await expect(folds.first().locator('img').first()).toBeVisible()

  // «Abrir todas» las abre todas y pasa a «Plegar todas».
  await page.getByRole('button', { name: 'Abrir todas las capturas' }).click()
  for (let i = 0; i < count; i++) await expect(folds.nth(i)).toHaveAttribute('open', '')
  await page.getByRole('button', { name: 'Plegar todas las capturas' }).click()
  for (let i = 0; i < count; i++) await expect(folds.nth(i)).not.toHaveAttribute('open')
  await context.close()
})

// «Encima del juego» (PREM-5, DESIGN.md, Game overlay): con Premium, en la guía completa (y en
// /compacto, que sigue en el código).
const OVERLAY = 'Abrir la guía en una ventana pequeña encima del juego'

test('«Encima del juego» no está en la guía completa sin Premium ni en el candado', async ({
  page,
}) => {
  await page.goto(`${ORIGIN}/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await expect(page.getByRole('button', { name: OVERLAY })).toHaveCount(0)
  await page.goto(`${ORIGIN}${COMPACT}`)
  await expect(lock(page)).toBeVisible()
  await expect(page.getByRole('button', { name: OVERLAY })).toHaveCount(0)
})

test('con Premium: «Encima del juego» abre la guía completa en una ventana, un paso a la vez', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${seedGuide.slug}`)
  const steps = page.locator('.qstep')
  const total = await steps.count()
  expect(total).toBeGreaterThan(2)

  // Chromium tiene Document Picture-in-Picture: la ventana llega como otra página.
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OVERLAY }).click(),
  ])
  await expect(overlay.getByText(`Paso 1 de ${total}`)).toBeVisible()
  await expect(overlay.getByRole('button', { name: 'Anterior' })).toBeDisabled()
  await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step')

  // Lo que dice el paso 1 de la página es lo que dice la ventana.
  const first = (await steps.nth(0).locator('.qstep__body > p').first().innerText()).trim()
  await expect(overlay.locator('.ov__text')).toContainText(first.slice(0, 40))

  // La captura grande se abre en su propia ventana y Escape la cierra: la pequeña no cambia.
  // Dónde se coloca lo prueba guide-overlay.test.tsx: aquí Picture-in-Picture llega como una
  // página del tamaño de la pantalla, no como la ventana pequeña.
  await overlay.getByRole('button', { name: 'Ver capturas' }).click()
  const [shotWindow] = await Promise.all([
    context.waitForEvent('page'),
    overlay.locator('.ov__shots button').first().click(),
  ])
  await expect(shotWindow.getByRole('button', { name: 'Cerrar la captura' })).toBeVisible()
  await expect(shotWindow.locator('img')).toHaveAttribute('src', /^https?:\/\//)
  await expect(overlay.locator('.ov__big')).toHaveCount(0)
  // La ventana se cierra mientras Playwright aún suelta la tecla: lo que cuenta es el cierre.
  const closed = shotWindow.waitForEvent('close')
  await shotWindow.keyboard.press('Escape').catch(() => {})
  await closed

  await overlay.getByRole('button', { name: 'Siguiente' }).click()
  await expect(overlay.getByText(`Paso 2 de ${total}`)).toBeVisible()
  // El consejo de Torre del paso 2, compacto en la ventana de 320×440: su cara pequeña va
  // dentro del bocadillo, en la línea del título.
  await overlay.setViewportSize({ width: 320, height: 440 })
  const tip = overlay.locator('.ov__text .torre')
  await expect(tip).toContainText(seedGuide.tips)
  // La ventana baja sus propias hojas de estilo: hasta que llegan, la cara sale a su tamaño de
  // página. Y se mide todo a la vez, para que ningún cambio caiga entre dos medidas.
  await overlay.waitForFunction(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every((l) => l.sheet),
  )
  const { face, box, title } = await tip.evaluate((el) => {
    const rect = (selector: string) => {
      const { x, y, width, height } = el.querySelector(selector)!.getBoundingClientRect()
      return { x, y, width, height }
    }
    return {
      face: rect('.torre__face'),
      box: rect('.torre__box'),
      title: rect('.torre__box > :is(h2, h3, h4)'),
    }
  })
  expect(face.width).toBeLessThan(36)
  expect(face.x).toBeGreaterThan(box.x)
  expect(face.y).toBeGreaterThan(box.y)
  expect(Math.abs(face.y + face.height / 2 - (title.y + title.height / 2))).toBeLessThan(3)
  await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(steps.nth(0)).not.toHaveAttribute('aria-current', 'step')
  await overlay.keyboard.press('ArrowRight')
  await expect(overlay.getByText(`Paso 3 de ${total}`)).toBeVisible()
  await expect(overlay.locator('html')).toHaveClass(/ov-doc/)

  // Cerrarla quita la marca; volver a abrirla sigue en su paso.
  await overlay.close()
  await expect(page.locator('.qstep[aria-current="step"]')).toHaveCount(0)
  const [again] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OVERLAY }).click(),
  ])
  await expect(again.getByText(`Paso 3 de ${total}`)).toBeVisible()
  await context.close()
})

test('con cuenta gratis: la guía completa no trae «Encima del juego»', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(`/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  // Con la cuenta ya conocida: el botón de Guardar es lo que llega a la cabecera.
  await expect(page.getByRole('button', { name: /Guardar/ })).toBeVisible()
  await expect(page.getByRole('button', { name: OVERLAY })).toHaveCount(0)
  await context.close()
})

test('una dirección que no es una guía de misión es 404', async ({ page }) => {
  const response = await page.goto(`${ORIGIN}/compacto/${seedGuide.achievement.slug}`)
  expect(response!.status()).toBe(404)
  await expect(page.locator('main').getByRole('searchbox')).toBeVisible()
})

test('el Ko-fi flotante no sale: tapaba los controles de la derecha (UX-10)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 })
  await page.goto(`${ORIGIN}${COMPACT}`)
  await expect(page.locator('.kofi-dock')).toHaveCount(1)
  await farFromFooter(page)
  await expect(page.locator('.kofi-fab')).toBeHidden()
})
