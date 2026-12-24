import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'
import { removeTraders, soulsOf, trader } from './fixtures/cuentas-intercambios'
import { indexChecklists } from './seed/checklists-index'

// El intercambio de almas (C2; DESIGN.md, Soul trades), de punta a punta con dos cuentas. Un servidor
// del juego para cada prueba: la base se comparte y la gente de otra no puede salir aquí.
const [boss, pikopi] = indexChecklists.souls.monsters
const LIST = `/${indexChecklists.soulsPublished.slug}`

const lin = (server: string) => ({ name: 'Lin', server, gender: 'f', breedId: 4 })
const kiwi = (server: string) => ({ name: 'Kiwi', server, gender: 'm', breedId: 9 })
/** A Lin le sobra el jefe y a Kiwi el archimonstruo, y a cada uno le falta el del otro. */
const LIN_SOULS = { [boss.dofusId]: 2 }
const KIWI_SOULS = { [pikopi.dofusId]: 3 }

const button = (page: Page) => page.locator('[data-trades] button')
const panel = (page: Page) => page.getByRole('dialog', { name: 'Cambiar almas' })
const notice = (page: Page) => page.getByRole('region', { name: 'Aviso de los intercambios' })
/** Pregunta en su sitio y se contesta que sí. */
async function decide(page: Page, action: string, yes: string) {
  await page.getByRole('button', { name: action, exact: true }).click()
  await page.getByRole('group', { name: 'Confirmar' }).getByRole('button', { name: yes }).click()
}

/**
 * El JavaScript de la página, en KB de 1000 bytes y con 300 bytes de cabecera por archivo, como lo
 * cuenta Lighthouse. Por el tamaño del archivo: lo que ya estaba en la caché también cuenta. Sin lo
 * que la primera visita vuelve a pedir con `fetch` para guardarlo sin conexión.
 */
const scripts = (page: Page) =>
  page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter(
        ({ name, initiatorType }) =>
          initiatorType !== 'fetch' && new URL(name).pathname.endsWith('.js'),
      )
      .map(({ name, encodedBodySize }) => ({ name, kb: (encodedBodySize + 300) / 1000 })),
  )
const scriptKb = async (page: Page) =>
  (await scripts(page)).reduce((total, { kb }) => total + kb, 0)

/** Sin fallos de accesibilidad, cuando ya nada se mueve: axe mide el color con la opacidad del momento. */
async function noViolations(page: Page, within: string) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity)
      .every((one) => one.playState !== 'running'),
  )
  const { violations } = await new AxeBuilder({ page }).include(within).analyze()
  expect(violations).toEqual([])
}

test.afterEach(removeTraders)

test('dos personas cambian un alma: oferta, respuesta, mensajes y cada lista al día', async ({
  playwright,
  browser,
}) => {
  const a = await trader(playwright, browser, { character: lin('Rafal'), souls: LIN_SOULS })
  const b = await trader(playwright, browser, { character: kiwi('Rafal'), souls: KIWI_SOULS })
  await b.page.goto('/novedades')
  await expect(b.page.locator('.acct-av').first()).toBeVisible()

  // Lin, desde su lista del Ocre.
  await a.page.goto(LIST)
  await expect(button(a.page)).toContainText('1 persona encaja contigo')
  const chip = a.page.getByRole('button', { name: `La ofrece 1: ${pikopi.name}` })
  await a.page.getByRole('button', { name: /^Etapa 2/ }).click()
  await expect(chip).toBeVisible()
  await button(a.page).click()
  await expect(panel(a.page)).toBeVisible()
  await noViolations(a.page, '.tb-panel')
  await panel(a.page).getByRole('button', { name: 'Kiwi' }).click()
  // Ya viene con el cambio que les sirve a los dos.
  await expect(panel(a.page).getByText('Recibes 1 · Das 1')).toBeVisible()
  await panel(a.page).getByLabel('Mensaje').fill('Hoy estoy en Astrub.')
  await noViolations(a.page, '.tb-panel')
  await panel(a.page).getByRole('button', { name: 'Enviar oferta' }).click()
  await expect(a.page.getByText('Oferta enviada. Te avisamos cuando Kiwi conteste.')).toBeVisible()

  // A Kiwi le llega sin recargar, y la acepta en la página.
  await expect(notice(b.page)).toContainText('Lin te ofrece un cambio')
  await notice(b.page).getByRole('link', { name: 'Abrir' }).click()
  await expect(b.page).toHaveURL(/\/intercambios\?/)
  await expect(b.page.getByText('Hoy estoy en Astrub.')).toBeVisible()
  await noViolations(b.page, '.tb-page')
  await decide(b.page, 'Aceptar', 'Aceptar')

  // Con movimiento reducido, el menú «…» también recibe el foco.
  await b.page.emulateMedia({ reducedMotion: 'reduce' })
  await b.page.getByRole('button', { name: 'Más opciones: Lin', exact: true }).click()
  await expect(b.page.getByRole('menuitem', { name: 'Reportar' }).first()).toBeFocused()
  await b.page.keyboard.press('Escape')
  await b.page.emulateMedia({ reducedMotion: 'no-preference' })

  // Lin lo ve y se escriben.
  await expect(panel(a.page).getByText('Aceptado: hagan el cambio en el juego')).toBeVisible()
  await b.page.getByLabel('Tu mensaje').fill('Voy para allá.')
  await b.page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await expect(panel(a.page).getByText('Voy para allá.')).toBeVisible()

  // Cada uno confirma, y su lista cambia.
  await decide(a.page, 'Ya lo hicimos', 'Sí, actualizar mi lista')
  await expect(b.page.getByText('Lin dice que ya lo hicieron')).toBeVisible()
  await decide(b.page, 'Ya lo hicimos', 'Sí, actualizar mi lista')
  await expect(b.page.getByText('Cambio hecho')).toBeVisible()
  await expect(panel(a.page).getByText('Cambio hecho')).toBeVisible()
  await expect.poll(() => soulsOf(a)).toEqual({ [boss.dofusId]: 1, [pikopi.dofusId]: 1 })
  await expect.poll(() => soulsOf(b)).toEqual({ [boss.dofusId]: 1, [pikopi.dofusId]: 2 })
  await a.context.close()
  await b.context.close()
})

test('sin cuenta no hay nada en la lista, y la página pide entrar y vuelve', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: ORIGIN })
  const page = await context.newPage()
  await page.goto(LIST)
  await expect(page.locator('[data-sl-own]').first()).toBeEnabled()
  await expect(button(page)).toHaveCount(0)
  await page.goto('/intercambios?ver=mios')
  await expect(page).toHaveURL(/\/entrar\?.*intercambios/)
  expect((await context.request.get('/api/intercambios')).status()).toBe(401)
  await context.close()
})

test('con cuenta gratis se ofrece un cambio a otros, y ofrecer las repetidas es de Premium', async ({
  playwright,
  browser,
}) => {
  const other = await trader(playwright, browser, {
    character: kiwi('Mikhal'),
    souls: KIWI_SOULS,
  })
  const { page, context } = await trader(playwright, browser, {
    character: lin('Mikhal'),
    souls: { [boss.dofusId]: 1 },
    premium: false,
  })
  await page.goto(LIST)
  await expect(button(page)).toContainText('1 persona ofrece las que te faltan')
  await button(page).click()
  await panel(page).getByRole('button', { name: 'Mis almas' }).click()
  await expect(panel(page).getByText('Ofrecer tus repetidas es de Premium')).toBeVisible()
  await noViolations(page, '.tb-panel')
  await panel(page).getByRole('button', { name: 'Gente', exact: true }).click()
  await panel(page).getByRole('button', { name: 'Kiwi' }).click()
  const send = panel(page).getByRole('button', { name: 'Enviar oferta' })
  await panel(page)
    .getByRole('button', { name: `Añadir ${boss.name}` })
    .click()
  await send.click()
  await expect(page.getByText('Oferta enviada. Te avisamos cuando Kiwi conteste.')).toBeVisible()
  await context.close()
  await other.context.close()
})

// Lighthouse mide sin cuenta (DESIGN.md, Performance budgets) y no ve este coste: aquí se suma lo que
// los intercambios le añaden a una página con sesión.
test('con sesión, el botón añade 3 KB como mucho a la lista del Ocre', async ({
  playwright,
  browser,
}) => {
  const other = await trader(playwright, browser, { character: kiwi('Orukam'), souls: KIWI_SOULS })
  const { context, page } = await trader(playwright, browser, {
    character: lin('Orukam'),
    souls: LIN_SOULS,
    serviceWorkers: 'block',
  })
  const load = async (trades: boolean) => {
    await page.goto('about:blank')
    if (!trades) {
      await page.route('**/api/me', async (route) => {
        const response = await route.fetch()
        const { trades: _trades, ...me } = (await response.json()) as Record<string, unknown>
        await route.fulfill({ response, json: me })
      })
    }
    await page.goto(LIST, { waitUntil: 'networkidle' })
    await expect(page.locator('.acct-av').first()).toBeVisible()
    await expect(button(page)).toHaveCount(trades ? 1 : 0)
    await page.unroute('**/api/me')
    return scripts(page)
  }

  // El código que comparten las islas de la lista llega en uno de dos trozos, según cuál lo pida
  // antes: se repite hasta que las dos cargas lleven el mismo.
  await expect(async () => {
    const withButton = await load(true)
    const without = await load(false)
    expect(without.length).toBeGreaterThan(5)
    const same = new Set(without.map(({ name }) => name))
    expect(withButton.filter(({ name }) => same.has(name))).toHaveLength(without.length)
    const added = withButton.filter(({ name }) => !same.has(name))
    expect(added.length).toBeGreaterThan(0)
    expect(added.reduce((total, { kb }) => total + kb, 0)).toBeLessThanOrEqual(3)
  }).toPass()
  await context.close()
  await other.context.close()
})

test('la página de los intercambios añade 20 KB como mucho a una página con sesión', async ({
  playwright,
  browser,
}) => {
  const other = await trader(playwright, browser, { character: kiwi('Sombra'), souls: KIWI_SOULS })
  const { context, page } = await trader(playwright, browser, {
    character: lin('Sombra'),
    souls: LIN_SOULS,
    serviceWorkers: 'block',
  })
  await page.goto('/novedades', { waitUntil: 'networkidle' })
  await expect(page.locator('.acct-av').first()).toBeVisible()
  const without = await scriptKb(page)
  await page.goto('/intercambios', { waitUntil: 'networkidle' })
  await expect(page.getByRole('button', { name: 'Kiwi' })).toBeVisible()
  const trades = await scriptKb(page)

  expect(without).toBeGreaterThan(100)
  expect(trades).toBeGreaterThan(without)
  expect(trades - without).toBeLessThanOrEqual(20)
  await context.close()
  await other.context.close()
})
