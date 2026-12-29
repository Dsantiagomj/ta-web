import { expect, test, type Page } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { expectFocusInSettings } from './fixtures/encima'
import { farFromFooter } from './fixtures/kofi'
import { locationOf } from './location'
import { seedGuide } from './seed/guides'

// El modo compacto (PREM-2, DESIGN.md, Compact mode) contra el servidor con las cuentas
// encendidas. /compacto/<slug> decide en el servidor: con Premium, la guía compacta; sin él, a
// la guía completa, y la compacta no viaja (cuentas-premium S2).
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

// La guía completa ya no ofrece el modo compacto (guia-propuesta-d, S2): la página sigue
// existiendo y se prueba aquí, pero nada de la web lleva a ella.
test('la guía completa no enseña el selector ni enlaza al modo compacto', async ({ page }) => {
  await page.goto(`${ORIGIN}/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await expect(page.getByRole('navigation', { name: 'Vista de la guía' })).toHaveCount(0)
  await expect(page.locator('a[href^="/compacto"]')).toHaveCount(0)
})

test('sin cuenta: lleva a la guía completa, sin guardarse en ninguna caché', async ({ page }) => {
  const response = await page.request.get(`${ORIGIN}${COMPACT}`, { maxRedirects: 0 })
  expect(response.status()).toBe(307)
  expect(locationOf(response.headers())).toBe(`/${seedGuide.slug}`)
  expect(response.headers()['cache-control']).toMatch(/private/)
  expect(response.headers()['cache-control']).toMatch(/no-store/)
  // Quien no tiene el derecho no recibe la guía compacta, tampoco en el cuerpo de la redirección.
  const body = await response.text()
  for (const text of GUIDE_ONLY) expect(body).not.toContain(text)

  await page.goto(`${ORIGIN}${COMPACT}`)
  await expect(page).toHaveURL(`${ORIGIN}/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
})

test('con cuenta gratis: también a la guía completa', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(COMPACT)
  await expect(page).toHaveURL(new RegExp(`//[^/]+/${seedGuide.slug}$`))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await context.close()
})

test('con Premium: la guía compacta, sin fondo ni render, con las capturas plegadas', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const response = await page.goto(COMPACT)
  // El control de la prueba de arriba: con Premium, todo eso sí está.
  const body = await response!.text()
  for (const text of GUIDE_ONLY) expect(body).toContain(text)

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
/** «Paso 1 de 3»: cuántos pasos tiene la guía de la ventana. */
const stepCount = async (overlay: Page) =>
  Number((await overlay.locator('.ov__where').innerText()).match(/de (\d+)/)![1])

test('«Encima del juego» no está en la guía completa sin Premium', async ({ page }) => {
  await page.goto(`${ORIGIN}/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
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

  // Con Necesitarás abierto, el resto de la ventana sigue respondiendo: la capa que copia cada
  // objeto se queda en su fila.
  const needs = overlay.locator('.ov__needs')
  await needs.locator('summary').click()
  await expect(needs.getByText(seedGuide.needsItems[0]!.name)).toBeVisible()
  await overlay.getByRole('button', { name: 'Siguiente' }).click()
  await expect(overlay.getByText(`Paso 2 de ${total}`)).toBeVisible()
  await overlay.getByRole('button', { name: 'Anterior' }).click()
  await needs.locator('summary').click()
  await expect(needs).not.toHaveAttribute('open')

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
  // El consejo de Torre del paso 2, compacto en la ventana de 320×440: su cara pequeña se asoma
  // al bocadillo, al lado del título.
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
      title: rect('.torre > :is(h2, h3, h4)'),
    }
  })
  expect(face.width).toBeLessThan(48)
  expect(face.x).toBeGreaterThan(box.x)
  expect(Math.abs(face.y + face.height - box.y)).toBeLessThan(1)
  expect(title.x).toBeGreaterThanOrEqual(face.x + face.width)
  expect(title.y + title.height).toBeLessThanOrEqual(box.y)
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

test('los ajustes de «Encima del juego» y «Marcar como hecha» en el último paso', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${seedGuide.slug}`)
  const pageButton = page.locator('.qd__btn--on')
  await expect(pageButton).toBeEnabled()
  const openOverlay = async () => {
    const [overlay] = await Promise.all([
      context.waitForEvent('page'),
      page.getByRole('button', { name: OVERLAY }).click(),
    ])
    await overlay.setViewportSize({ width: 320, height: 440 })
    return overlay
  }
  const overlay = await openOverlay()
  await expect(overlay.locator('.ov__shots')).toHaveCount(0)

  // Cada ajuste se aplica al momento; el panel cabe a lo ancho en la ventana pequeña.
  await overlay.getByRole('button', { name: 'Ajustes de la ventana' }).click()
  const panel = overlay.getByRole('dialog', { name: 'Ajustes' })
  await panel.getByRole('radio', { name: 'A lo ancho' }).click()
  await panel.getByRole('radio', { name: 'Grande' }).click()
  await panel.getByRole('radio', { name: 'Claro' }).click()
  await expect(overlay.locator('html')).toHaveAttribute('data-mode', 'light')
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await expectFocusInSettings(overlay)
  await overlay.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(overlay.getByRole('button', { name: 'Ajustes de la ventana' })).toBeFocused()
  await expect(overlay.locator('.ov__shots[data-wide] img').first()).toBeVisible()

  // El último paso marca la misión en la página, con el personaje activo.
  const total = await page.locator('.qstep').count()
  for (let i = 1; i < total; i++) await overlay.keyboard.press('ArrowRight')
  await overlay.getByRole('button', { name: 'Marcar como hecha' }).click()
  await expect(pageButton).toHaveAttribute('aria-pressed', 'true')
  await expect(overlay.locator('.ov__where')).toHaveText(`Paso ${total} de ${total} · Hecha`)

  // Cerrarla, recargar y volver a abrirla: lo escogido sigue, y la misión también.
  await overlay.close()
  await page.reload()
  await expect(pageButton).toHaveAttribute('aria-pressed', 'true')
  const again = await openOverlay()
  await expect(again.locator('html')).toHaveAttribute('data-mode', 'light')
  await expect(again.locator('.ov')).toHaveAttribute('data-size', '3')
  await again.getByRole('button', { name: 'Hecha · deshacer' }).click()
  await expect(pageButton).toHaveAttribute('aria-pressed', 'false')
  await context.close()
})

test('al acabar, la ventana sigue con la siguiente misión del logro sin cerrarse', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${seedGuide.prerequisite.slug}`)
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OVERLAY }).click(),
  ])
  await overlay.setViewportSize({ width: 320, height: 440 })
  const nav = overlay.locator('.ov__nav')
  const fits = () => nav.evaluate((el) => el.scrollWidth - el.clientWidth)
  /** Las líneas que ocupa el texto de «Marcar como hecha». */
  const markLines = () =>
    overlay.locator('.ov__done').evaluate((el) => {
      const text = document.createRange()
      text.selectNodeContents(el.lastChild!)
      return text.getClientRects().length
    })
  await expect(overlay.locator('.ov__nextq')).toContainText(seedGuide.title)
  expect(await fits()).toBe(0)
  expect(await markLines()).toBe(1)
  await overlay.locator('.ov__go').click()

  // La ventana cambia de guía; la página sigue en la suya.
  await expect(overlay.locator('.ov__title')).toHaveText(seedGuide.title)
  await expect(overlay.locator('.ov__where')).toContainText('Paso 1 de')
  await expect(page).toHaveURL(new RegExp(`/${seedGuide.prerequisite.slug}$`))
  await expect(page.locator('[data-overlay-here]')).toHaveCount(0)

  // Se marca hecha desde la ventana, y su página lo sabe.
  for (let i = 1; i < (await stepCount(overlay)); i++) await overlay.keyboard.press('ArrowRight')
  await overlay.getByRole('button', { name: 'Marcar como hecha' }).click()
  await expect(overlay.locator('.ov__where')).toContainText('Hecha')
  // La siguiente de esta solo tiene un borrador: aquí acaba.
  await expect(overlay.locator('.ov__go')).toHaveCount(0)
  await page.goto(`/${seedGuide.slug}`)
  await expect(page.locator('.qd__btn--on')).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

test('la lupa abre otra guía en la misma ventana, y «Anterior» vuelve donde se dejó', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${seedGuide.prerequisite.slug}`)
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OVERLAY }).click(),
  ])
  await overlay.setViewportSize({ width: 320, height: 440 })
  if ((await stepCount(overlay)) > 1) await overlay.keyboard.press('ArrowRight')
  const left = await overlay.locator('.ov__where').innerText()

  await overlay.getByRole('button', { name: 'Buscar otra guía' }).click()
  const field = overlay.getByRole('combobox')
  await expect(field).toBeFocused()
  await field.fill('seis pies')
  await expect(overlay.getByRole('option').first()).toContainText(seedGuide.title)
  await field.press('Enter')

  // La ventana cambia de guía sin cerrarse; la página sigue en la suya.
  await expect(overlay.locator('.ov__title')).toHaveText(seedGuide.title)
  await expect(overlay.locator('.ov__where')).toContainText('Paso 1 de')
  await expect(overlay.locator('.ovs')).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/${seedGuide.prerequisite.slug}$`))

  await overlay.getByRole('button', { name: 'Anterior' }).click()
  await expect(overlay.locator('.ov__title')).toHaveText(seedGuide.prerequisite.title)
  await expect(overlay.locator('.ov__where')).toHaveText(left)
  await context.close()
})

test('una guía sin Necesitarás: el paso llena la ventana entre la cabecera y los botones', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${seedGuide.slug}`)
  await expect(page.getByRole('button', { name: OVERLAY })).toBeVisible()
  // La ventana lee la guía de la página: sin estas listas es una guía sin Necesitarás.
  await page.locator('.needs__items, .needs__notes').evaluateAll((lists) => {
    for (const list of lists) list.remove()
  })
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OVERLAY }).click(),
  ])
  await overlay.setViewportSize({ width: 320, height: 440 })
  await expect(overlay.locator('.ov__text')).toBeVisible()
  await expect(overlay.locator('.ov__needs')).toHaveCount(0)
  await expect
    .poll(() => overlay.locator('.ov__steps').evaluate((el) => el.clientHeight))
    .toBeGreaterThan(250)
  await expect
    .poll(() => overlay.locator('.ov__nav').evaluate((el) => el.clientHeight))
    .toBeLessThan(80)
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

test('el Ko-fi flotante no sale: tapaba los controles de la derecha (UX-10)', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.setViewportSize({ width: 390, height: 640 })
  await page.goto(COMPACT)
  await expect(page).toHaveURL(new RegExp(`${COMPACT}$`))
  await expect(page.locator('.kofi-dock')).toHaveCount(1)
  await farFromFooter(page)
  await expect(page.locator('.kofi-fab')).toBeHidden()
  await context.close()
})
