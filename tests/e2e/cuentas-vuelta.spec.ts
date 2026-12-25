import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { memberCookies } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { formatDefects, lintLayout } from './layout-lint.ts'
import { seedChecklists } from './seed/checklists'

// Del paso a la página del tablero y de vuelta al mismo sitio, y el aviso de una respuesta (C1;
// DESIGN.md, Notice board). Cada prueba busca en un servidor distinto, también de los de
// cuentas-tablero.spec.ts y cuentas-anuncios.spec.ts: la base se comparte.

const QUEST = '1976'
const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const STEP = `${CHECKLIST}#paso-1`
const LABEL = /^Volver al paso 1 de /

const button = (page: Page) => page.locator('.tb-open:visible')
const panel = (page: Page) => page.getByRole('dialog', { name: 'Buscar gente' })
/** Dónde está la página, y dónde el paso, que se desliza por su cuenta. */
const place = (page: Page) =>
  page.evaluate(() => [
    Math.round(scrollY),
    Math.round(document.querySelector('.ck-step[data-open] .ck-step__scroll')!.scrollTop),
  ])

test.afterEach(({ playwright }) => removePublished(playwright))

test('«Ver en grande» y la vuelta: el mismo paso, la misma altura y la misma conversación, con la red lenta', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const kiwi = { name: 'Kiwi', server: 'Sombra', gender: 'm', breedId: 8 }
  const { id } = await publish(playwright, browser, kiwi, { ref: QUEST, body: 'A las nueve.' })
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Sombra', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 1440, height: 640 })
  await page.goto(STEP)
  await button(page).click()
  await panel(page).getByRole('button', { name: /Kiwi/ }).click()
  await expect(panel(page)).toContainText('A las nueve.')
  await panel(page).getByLabel('Tu respuesta').fill('Me apunto si')
  await page.evaluate(() => {
    scrollTo({ top: 180, behavior: 'instant' })
    document.querySelector('.ck-step[data-open] .ck-step__scroll')!.scrollTop = 40
  })
  const before = await place(page)
  expect(before[0]).toBeGreaterThan(0)
  await panel(page).getByRole('link', { name: 'Ver en grande' }).click()

  await expect(page).toHaveURL(new RegExp(`/tablero\\?para=step%3A.+&anuncio=${id}$`))
  await expect(page.getByLabel('Tu respuesta')).toHaveValue('Me apunto si')
  await page.getByLabel('Tu respuesta').fill('Me apunto si queda sitio.')
  const back = page.getByRole('link', { name: LABEL })
  await expect(back).toBeVisible()
  expect(formatDefects(await lintLayout(page))).toBe('')

  // La red lenta de un móvil: el paso, la cuenta y el panel llegan mucho después que la página.
  const network = await context.newCDPSession(page)
  await network.send('Network.enable')
  await network.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 400,
    downloadThroughput: 200_000,
    uploadThroughput: 90_000,
  })
  await network.send('Network.setCacheDisabled', { cacheDisabled: true })
  await back.click({ noWaitAfter: true })
  await expect(panel(page)).toBeVisible({ timeout: 45_000 })
  await expect(panel(page).getByLabel('Tu respuesta')).toHaveValue('Me apunto si queda sitio.', {
    timeout: 15_000,
  })
  await expect.poll(() => place(page)).toEqual(before)
  await expect(page).toHaveURL(STEP)

  // Una vuelta vale una vez: recargar enseña la página sin panel.
  await page.reload()
  await expect(button(page)).toBeVisible({ timeout: 45_000 })
  await page.waitForTimeout(500)
  await expect(panel(page)).toBeHidden()
  await context.close()
})

test('en el móvil se vuelve con el foco en el botón del paso, también con la flecha de atrás', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Mikhal', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 390, height: 844 })
  for (const leave of [
    () => page.getByRole('link', { name: LABEL }).click(),
    () => page.goBack(),
  ]) {
    await page.goto('/')
    await page.goto(STEP)
    await button(page).click()
    await expect(panel(page)).toContainText('Todavía nadie busca gente para este paso.')
    expect(formatDefects(await lintLayout(page))).toBe('')
    await panel(page).getByRole('link', { name: 'Ver todos los anuncios' }).click()
    await expect(page).toHaveURL('/tablero')
    await expect(page.getByText('Nadie busca gente en Mikhal.')).toBeVisible()
    await leave()
    await expect(button(page)).toBeFocused()
    await expect(panel(page)).toBeHidden()
  }
  // Desde el menú de la cuenta no se viene de ningún paso.
  await page.keyboard.press('Escape')
  await page.locator('.acct-btn').click()
  await page.locator('.acct-menu').getByRole('link', { name: 'Tablero' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tablero' })).toBeVisible()
  await expect(page.getByRole('link', { name: LABEL })).toHaveCount(0)
  await context.close()
})

test('una respuesta avisa una vez, en cualquier página, y lleva a su conversación', async ({
  playwright,
  browser,
}) => {
  const kiwi = { name: 'Kiwi', server: 'Orukam', gender: 'm', breedId: 8 }
  const { id, cookie } = await publish(playwright, browser, kiwi, { ref: QUEST })
  const lin = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Orukam', gender: 'f', breedId: 4 },
  })
  await lin.page.setViewportSize({ width: 1440, height: 900 })
  await lin.page.goto(`/tablero?anuncio=${id}`)
  await lin.page.getByLabel('Tu nivel').fill('200')
  await lin.page.getByLabel('Tu respuesta').fill('Voy contigo.')
  await lin.page.getByRole('button', { name: 'Responder' }).click()
  await expect(lin.page.locator('.tb-msgs')).toContainText('Voy contigo.')
  await lin.context.close()

  const context = await browser.newContext()
  await context.addCookies([...memberCookies(cookie)])
  const page = await context.newPage()
  const notice = page.getByRole('region', { name: 'Aviso del tablero' })
  await page.goto('/')
  await expect(notice).toContainText('Lin te respondió')
  await expect(notice).toContainText('Voy contigo.')
  await page.waitForFunction(() =>
    document
      .querySelector('.tb-ping')!
      .getAnimations()
      .every((one) => one.playState !== 'running'),
  )
  const { violations } = await new AxeBuilder({ page }).include('.tb-ping').analyze()
  expect(violations).toEqual([])
  await notice.getByRole('link', { name: 'Abrir' }).click()
  await expect(page).toHaveURL(`/tablero?ver=mios&anuncio=${id}`)
  await expect(page.locator('.tb-msgs')).toContainText('Voy contigo.')
  await expect(notice).toHaveCount(0)
  await page.goto('/')
  await expect(page.locator('.acct-btn')).toBeVisible()
  await expect(notice).toBeHidden()
  await context.close()
})
