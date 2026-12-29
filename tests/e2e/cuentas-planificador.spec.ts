import { expect, test, type Page } from '@playwright/test'

import { ORIGIN, memberCookies, newClient } from './fixtures/cuentas-api'
import { DEFAULT_CHARACTER, signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { farFromFooter } from './fixtures/kofi'
import { scriptKb, scripts } from './fixtures/peso'
import { formatDefects, lintLayout } from './layout-lint.ts'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide, sharedDungeonGuide } from './seed/guides'

// Planificador de Dofus (PREM-10): con Premium, elegir el Dofus Ocre arma la ruta de lo que
// falta. En la semilla, «Esto hace aguas» y «Aquí huele a gas» piden la misma
// mazmorra (la de Kumijo) y ninguna depende de la otra: van juntas y la mazmorra se hace una
// vez. «Seis pies bajo tierra» también la pide, pero depende de «Esto hace aguas»: va después,
// en su zona. Sin Premium, las tarjetas sin pulsar, el candado y una ruta de ejemplo escrita a
// mano (AU-34); los datos no salen.

const PLANNER = '/planificador'
const OCRE = seedDofus.ocre
const LOCK =
  'Elige tus Dofus y te armamos la ruta con lo que te falta y la lista de lo que vas a necesitar.'
const TOGETHER = 'Mazmorras juntas'
const DUNGEON = seedGuide.dungeon.name
// El objeto que nombra una nota de Necesitarás de «Seis pies bajo tierra» («1 x Pico de tofu.»).
const NOTE_ITEM = 'Pico de tofu'

const card = (page: Page) => page.getByRole('button', { name: new RegExp(OCRE.name) })
const sample = (page: Page) => page.getByRole('region', { name: 'Así se ve una ruta' })
const route = (page: Page) => page.getByRole('region', { name: 'Tu ruta' })
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ta-web:progress') ?? 'null'))

test('con Premium, el Ocre de ?dofus= arma la ruta y junta las misiones de la misma mazmorra', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)

  await page.goto(`${PLANNER}?dofus=${OCRE.slug}`)
  await expect(card(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(`Progreso de ${DEFAULT_CHARACTER.name}`)).toBeVisible()

  const plan = route(page)
  await expect(plan).toContainText('3 misiones en 2 paradas')
  // El Ocre no pide mazmorras propias: sin la parada «Antes de empezar».
  await expect(plan).not.toContainText('Antes de empezar')
  await expect(plan).toContainText(
    'Juntando las misiones que piden la misma mazmorra te ahorras 1 pasada',
  )

  // La parada de las mazmorras juntas, primero: sus tres pasos y la mazmorra una vez.
  const together = plan.getByRole('listitem').filter({ hasText: TOGETHER }).first()
  await expect(together).toContainText('Parada 1')
  await expect(together).toContainText('Te ahorras 1 pasada')
  await expect(together).toContainText(
    'Empieza estas misiones y avanza cada una hasta que su guía te mande a la mazmorra. Todavía no entres.',
  )
  await expect(together).toContainText(
    'Con todas activas, haz cada mazmorra una sola vez: cuenta para todas a la vez.',
  )
  await expect(together).toContainText('Sigue cada misión hasta el final y márcala arriba.')
  await expect(together).toContainText(DUNGEON)
  await expect(together).toContainText(
    `Una vez, cuenta para 2 misiones: ${seedGuide.prerequisite.title} y ${sharedDungeonGuide.title}`,
  )
  await expect(together.getByRole('link', { name: sharedDungeonGuide.title })).toHaveAttribute(
    'href',
    `/${sharedDungeonGuide.slug}`,
  )
  // «Seis pies bajo tierra» depende de «Esto hace aguas»: no va en la misma pasada.
  await expect(together).not.toContainText(seedGuide.title)
  await expect(plan).toContainText('Parada 2')
  await expect(plan.getByRole('link', { name: seedGuide.title })).toBeVisible()

  // La mazmorra hecha se guarda con el plan.
  const tick = together.getByRole('button', { name: new RegExp(`${DUNGEON} hecha`) })
  await tick.click()
  await expect(tick).toHaveAttribute('aria-pressed', 'true')

  // Marcar una misión es la misma marca que en toda la web, con «Deshacer».
  await plan
    .getByRole('button', { name: `Marcar «${sharedDungeonGuide.title}» como hecha` })
    .click()
  await expect(
    page.getByRole('status').filter({ hasText: sharedDungeonGuide.title }),
  ).toContainText('hecha')
  expect((await stored(page)).quests[String(sharedDungeonGuide.dofusId)]).toMatchObject({
    o: 'done',
  })
  await expect(plan).toContainText('2 misiones en')
  await expect(plan).not.toContainText(TOGETHER)
  await expect(plan.getByText('Ya hechas de estos Dofus (1)')).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(plan).toContainText('3 misiones en 2 paradas')

  // Lo elegido sigue tras recargar sin ?dofus=; quitarlo vacía la ruta.
  await page.goto(PLANNER)
  await expect(card(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(together).toBeVisible()
  await card(page).click()
  await expect(card(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(plan).toContainText('Elige al menos un Dofus y aquí sale la ruta.')
  await context.close()
})

// Lista de compras (PREM-11): en la semilla, de las misiones del Ocre solo «Seis pies bajo
// tierra» pide objetos: los dos que enlaza y el Pico de tofu que nombra una nota, como en su
// Necesitarás. Lo que tienes se guarda por personaje.
test('con Premium, la lista de compras suma lo que piden las misiones de la ruta', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  // El portapapeles del navegador de pruebas: se guarda lo copiado para leerlo.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          ;(window as unknown as { copied: string }).copied = text
        },
      },
    })
  })
  const [intestine, hair] = seedGuide.needsItems

  await page.goto(`${PLANNER}?dofus=${OCRE.slug}&vista=compras`)
  const shopTab = page.getByRole('tab', { name: /Lista de compras/ })
  await expect(shopTab).toHaveAttribute('aria-selected', 'true')
  await expect(shopTab).toContainText('3')
  const list = page.getByRole('tabpanel')
  await expect(list).toContainText(
    'Te faltan 3 objetos para la misión de tu ruta que pide algo. Marca lo que ya tienes.',
  )
  // La fila del objeto, no la tarjeta de su parada (que lleva su título).
  const itemRow = (name: string) =>
    list.getByRole('listitem').filter({ hasText: name, hasNot: page.getByRole('heading') })
  const row = itemRow(intestine.name)
  await expect(row).toContainText(`${intestine.quantity} × ${intestine.name}`)
  await expect(row.getByRole('link', { name: seedGuide.title })).toHaveAttribute(
    'href',
    `/${seedGuide.slug}`,
  )

  // Cuántas tienes: con el contador, y lo que falta se copia.
  await row.getByRole('button', { name: 'Una más' }).click()
  await expect(row.getByLabel(`Cuántas tienes de ${intestine.name}`)).toHaveValue('1')
  await list.getByRole('button', { name: 'Copiar lo que falta' }).click()
  await expect(page.getByRole('status')).toContainText('Lista copiada')
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(
    `Lista de compras de ${DEFAULT_CHARACTER.name}\n1 × ${intestine.name}\n1 × ${hair.name}\n1 × ${NOTE_ITEM}`,
  )

  // Marcar lo que ya tienes lo pasa a «Ya lo tienes», con «Deshacer».
  await list.getByRole('button', { name: `Ya tengo ${hair.name}` }).click()
  await expect(page.getByRole('status')).toContainText(`Ya tienes ${hair.name}`)
  await expect(list.getByText('Ya lo tienes (1)')).toBeVisible()
  await expect(shopTab).toContainText('2')

  // Se guarda para el personaje: sin ?vista sale la ruta y la lista sigue igual.
  await page.goto(PLANNER)
  await expect(page.getByRole('tab', { name: 'Tu ruta' })).toHaveAttribute('aria-selected', 'true')
  await shopTab.click()
  await expect(page).toHaveURL(/vista=compras/)
  await expect(
    itemRow(intestine.name).getByLabel(`Cuántas tienes de ${intestine.name}`),
  ).toHaveValue('1')
  await expect(list.getByText('Ya lo tienes (1)')).toBeVisible()

  // Hecha la misión, lo que pedía sale de la lista.
  await page.getByRole('tab', { name: 'Tu ruta' }).click()
  await page.getByRole('button', { name: `Marcar «${seedGuide.title}» como hecha` }).click()
  await expect(page.getByRole('status').filter({ hasText: seedGuide.title })).toContainText('hecha')
  await shopTab.click()
  await expect(list).toContainText('Las misiones que te faltan no piden ningún objeto.')
  await context.close()
})

// S7: la Dofawa sembrada no tiene misiones y su guía pide en Necesitarás «1 x Mazmorra
// Kumijo.» (casa con la Casa de los Espíritus por su jefe) y «Mazmorras nivel 200», que no
// nombra ninguna mazmorra y no sale.
test('con Premium, las mazmorras que pide la guía del Dofus van antes de empezar', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)

  await page.goto(`${PLANNER}?dofus=${seedDofus.dofawa.slug}`)
  const plan = route(page)
  await expect(plan).toContainText('1 mazmorra en 1 parada')
  const before = plan.getByRole('listitem').filter({ hasText: 'Mazmorras de tus Dofus' }).first()
  await expect(before).toContainText('Parada 1')
  await expect(before).toContainText('Antes de empezar')
  await expect(before).toContainText(
    'Tus Dofus piden estas mazmorras y ninguna misión de la ruta te manda a ellas.',
  )
  await expect(before).toContainText(DUNGEON)
  await expect(before).not.toContainText('nivel 200')

  // Hecha: el aviso con «Deshacer», la parada se va y queda en «Mazmorras hechas».
  await before.getByRole('button', { name: `Marcar «Mazmorra ${DUNGEON}» como hecha` }).click()
  await expect(page.getByRole('status')).toContainText(`Mazmorra ${DUNGEON} hecha`)
  await expect(plan.getByText('Mazmorras de tus Dofus')).toHaveCount(0)
  await expect(plan.getByText('Mazmorras hechas (1)')).toBeVisible()

  // Se guarda para el personaje.
  await page.reload()
  await expect(plan.getByText('Mazmorras hechas (1)')).toBeVisible()
  await expect(plan.getByText('Mazmorras de tus Dofus')).toHaveCount(0)

  // «Desmarcar» la devuelve a la ruta.
  await plan.getByText('Mazmorras hechas (1)').click()
  await plan.getByRole('button', { name: `Desmarcar «Mazmorra ${DUNGEON}»` }).click()
  await expect(plan.getByText('Mazmorras de tus Dofus')).toBeVisible()

  // Con el Ocre también elegido, sus misiones ya mandan a esa mazmorra: se hace con ellas en
  // «Mazmorras juntas» y no se repite antes de empezar.
  await card(page).click()
  await expect(plan.getByText(TOGETHER).first()).toBeVisible()
  await expect(plan.getByText('Mazmorras de tus Dofus')).toHaveCount(0)
  await context.close()
})

// El personaje llega con /api/me, que puede tardar más que el primer clic: en un navegador que
// aún no lo conoce, lo marcado antes tiene que quedarse en el personaje.
test('lo que se marca antes de que llegue el personaje se le queda guardado', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, {
    serviceWorkers: 'block',
  })
  await grantPremium(email)
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/api/me', async (route) => {
    await held
    await route.continue()
  })

  await page.goto(`${PLANNER}?dofus=${seedDofus.dofawa.slug}`)
  const plan = route(page)
  const who = page.getByText(`Progreso de ${DEFAULT_CHARACTER.name}`)
  await plan.getByRole('button', { name: `Marcar «Mazmorra ${DUNGEON}» como hecha` }).click()
  await expect(plan.getByText('Mazmorras hechas (1)')).toBeVisible()
  await expect(who).toBeHidden()

  answer()
  await expect(who).toBeVisible()
  await expect(plan.getByText('Mazmorras hechas (1)')).toBeVisible()
  await expect(plan.getByText('Mazmorras de tus Dofus')).toHaveCount(0)

  await page.reload()
  await expect(who).toBeVisible()
  await expect(plan.getByText('Mazmorras hechas (1)')).toBeVisible()
  await context.close()
})

// Lo del planificador va con la cuenta: dos navegadores ven lo mismo, lo que se quita en uno no
// vuelve desde el otro, y al salir no queda en el navegador porque ya está guardado.
test('lo que se marca se ve en otro navegador, y al cerrar sesión se va de este', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const keys = (at: Page) =>
    at.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('ta-web:planner')))
  /** Lo del planificador llegó a la cuenta, con la clave que se dice. */
  const sent = (at: Page, key: string) =>
    at.waitForResponse(
      (response) =>
        response.url().endsWith('/api/progress') &&
        response.ok() &&
        (response.request().postData() ?? '').includes(key),
    )

  await page.goto(PLANNER)
  await expect(page.getByText(`Progreso de ${DEFAULT_CHARACTER.name}`)).toBeVisible()
  const picks = sent(page, `pick:${seedDofus.dofawa.slug}`)
  await card(page).click()
  await page.getByRole('button', { name: new RegExp(seedDofus.dofawa.name) }).click()
  await picks

  const other = await browser.newContext({ baseURL: ORIGIN })
  await other.addCookies(memberCookies(cookie))
  const second = await other.newPage()
  await second.goto(PLANNER)
  const dofawa = second.getByRole('button', { name: new RegExp(seedDofus.dofawa.name) })
  await expect(card(second)).toHaveAttribute('aria-pressed', 'true')
  await expect(dofawa).toHaveAttribute('aria-pressed', 'true')
  const removal = sent(second, `pick:${OCRE.slug}`)
  await card(second).click()
  await removal
  await other.close()

  // El primero aún lo tiene marcado en su navegador: manda lo último que se hizo.
  await page.reload()
  await expect(card(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(
    page.getByRole('button', { name: new RegExp(seedDofus.dofawa.name) }),
  ).toHaveAttribute('aria-pressed', 'true')
  expect(await keys(page)).toHaveLength(1)

  await page.getByRole('button', { name: /^Tu cuenta/ }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.locator('header a.acct-in')).toBeVisible()
  expect(await keys(page)).toEqual([])
  await context.close()
})

/** La respuesta de la página no trae ninguna misión ni mazmorra de la ruta, ni en el HTML ni en RSC. */
async function expectNoData(page: Page) {
  for (const RSC of ['', '1']) {
    const headers = RSC ? { RSC } : undefined
    const body = await (await page.request.get(PLANNER, { headers })).text()
    expect(body).toContain('La tierra banquisa')
    for (const secret of [seedGuide.title, sharedDungeonGuide.title, DUNGEON])
      expect(body).not.toContain(secret)
  }
}

test('con cuenta gratis, las tarjetas sin pulsar, el candado y sin datos', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(`${PLANNER}?dofus=${OCRE.slug}`)
  await expect(page.getByText(LOCK)).toBeVisible()
  for (const link of await page.getByRole('link', { name: 'Ver Premium' }).all())
    await expect(link).toHaveAttribute('href', '/premium')
  await expect(sample(page)).toContainText(TOGETHER)
  // Las tarjetas están, pero inertes: sin elegir y sin la cuenta de lo que falta.
  await expect(page.locator('[data-plan-grid]')).toHaveAttribute('inert', '')
  await expect(card(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByText(/Te faltan \d+ de \d+/)).toHaveCount(0)
  await expect(page.getByRole('tab')).toHaveCount(0)
  await expect(route(page)).toHaveCount(0)
  await expectNoData(page)
  expect((await page.request.get('/api/planificador')).status()).toBe(403)
  await context.close()
})

test('sin sesión, el candado; los datos piden sesión', async ({ page }) => {
  await page.goto(PLANNER)
  await expect(page.getByText(LOCK)).toBeVisible()
  await expect(sample(page)).toContainText(TOGETHER)
  await expect(route(page)).toHaveCount(0)
  await expectNoData(page)
  expect((await page.request.get('/api/planificador')).status()).toBe(401)
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/planificador$/)
})

test('se llega desde el menú de Herramientas y desde la guía de cada Dofus', async ({ page }) => {
  await page.goto(`/${OCRE.slug}`)
  await expect(page.getByRole('link', { name: 'Planificar este Dofus' })).toHaveAttribute(
    'href',
    `${PLANNER}?dofus=${OCRE.slug}`,
  )
  await page.getByRole('button', { name: 'Herramientas', exact: true }).click()
  await expect(
    page.locator('#menu-comunidad').getByRole('link', { name: /^Planificador/ }),
  ).toHaveAttribute('href', PLANNER)
})

test('el Ko-fi flotante no sale: tapaba los controles de la derecha (UX-10)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 })
  await page.goto(PLANNER)
  await expect(page.locator('.kofi-dock')).toHaveCount(1)
  await farFromFooter(page)
  await expect(page.locator('.kofi-fab')).toBeHidden()
})

test('sin Premium, el ejemplo va antes de las tarjetas en el móvil y a su lado en el escritorio (AU-34)', async ({
  page,
}) => {
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(PLANNER)
  // Las tarjetas parecen elegibles y no lo son: el ejemplo asoma sin desplazarse y el candado
  // que lo explica sigue antes de ellas (UX-15).
  await expect(page.getByRole('heading', { name: 'Así se ve una ruta' })).toBeInViewport()
  const example = await box('.plan-ex')
  const lock = await box('.mb-lock')
  expect(example.y + example.height).toBeLessThanOrEqual(lock.y)
  expect(lock.y + lock.height).toBeLessThanOrEqual((await box('[data-plan-grid]')).y)

  await page.setViewportSize({ width: 1440, height: 900 })
  const cards = await box('.plan-pick')
  expect((await box('.plan-ex')).x).toBeGreaterThanOrEqual(cards.x + cards.width)
  // Con las tarjetas a medio bajar, el ejemplo sigue a la vista con su botón entero.
  await page.evaluate(() => {
    const pick = document.querySelector<HTMLElement>('.plan-pick')!
    pick.style.minHeight = '200rem'
    window.scrollTo({ top: 900, behavior: 'instant' })
  })
  await expect(page.locator('.plan-ex .mb-btn')).toBeInViewport({ ratio: 1 })
})

test('sin Premium, nada se corta en ningún ancho y el código de la ruta no viaja (AU-34)', async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.goto(PLANNER, { waitUntil: 'networkidle' })
  expect(await scriptKb(page)).toBeLessThanOrEqual(155)
  const code = await Promise.all(
    (await scripts(page)).map(async ({ name }) => (await page.request.get(name)).text()),
  )
  expect(code.filter((one) => one.includes('Ya hechas de estos Dofus'))).toEqual([])
  // El ejemplo se corta a propósito, con un fundido: entero, se mira todo lo que lleva.
  await page.addStyleTag({ content: '.plan-ex__cut { max-height: none !important }' })
  for (const width of [390, 768, 1024, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    expect(formatDefects(await lintLayout(page, 'main')), `a ${width}`).toBe('')
    const example = (await page.locator('.plan-ex').boundingBox())!
    expect(example.width, `a ${width}`).toBeGreaterThan(340)
  }
  await context.close()
})

test('con Premium y dos personajes, se cambia de personaje desde el planificador (UX-16)', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await owner.dispose()
  expect(created.status()).toBe(201)

  // El mismo selector que en las checklists, junto a «Tus Dofus».
  await page.goto(PLANNER)
  const pick = page.locator('.plan-pick')
  const chip = pick.locator('.ck-chip')
  await expect(pick.locator('.ck-who__l')).toHaveText('Progreso de')
  await expect(chip).toHaveText(DEFAULT_CHARACTER.name)
  await card(page).click()
  await expect(card(page)).toHaveAttribute('aria-pressed', 'true')

  // Kiwi no eligió nada: su ruta empieza vacía.
  await chip.click()
  await page.getByRole('radio', { name: /Kiwi/ }).click()
  await expect(chip).toHaveText('Kiwi')
  await expect(card(page)).toHaveAttribute('aria-pressed', 'false')
  // Y de vuelta, lo de Lin sigue ahí.
  await chip.click()
  await page.getByRole('radio', { name: new RegExp(DEFAULT_CHARACTER.name) }).click()
  await expect(chip).toHaveText(DEFAULT_CHARACTER.name)
  await expect(card(page)).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

// Un navegador nuevo aún está trayendo lo del personaje cuando se cierra la sesión: la respuesta
// tardía no deja en él lo que la salida acaba de borrar.
test('lo de la cuenta que llega tarde no vuelve al navegador del que se sale', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, {
    serviceWorkers: 'block',
  })
  await grantPremium(email)
  const gate = () => {
    let open = () => {}
    const passed = new Promise<void>((resolve) => (open = resolve))
    return { open: () => open(), passed }
  }
  const pulled = gate()
  const left = gate()
  const entries = [{ kind: 'planner', key: `pick:${OCRE.slug}`, at: 1, value: true }]
  await page.route(/\/api\/progress\?.*kind=planner/, async (route) => {
    await pulled.passed
    await route.fulfill({ json: { entries, now: Date.now() } })
  })
  await page.route('**/api/auth/sign-out', async (route) => {
    await left.passed
    await route.continue()
  })

  await page.goto(PLANNER)
  await expect(page.getByText(`Progreso de ${DEFAULT_CHARACTER.name}`)).toBeVisible()
  const leaving = page.waitForRequest('**/api/auth/sign-out')
  await page.getByRole('button', { name: /^Tu cuenta/ }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await leaving
  const late = page.waitForResponse(/\/api\/progress\?.*kind=planner/)
  pulled.open()
  await (await late).finished()
  left.open()
  await expect(page.locator('header a.acct-in')).toBeVisible()
  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys.filter((key) => key.startsWith('ta-web:planner'))).toEqual([])
  await context.close()
})
