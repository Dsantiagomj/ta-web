import { expect, test, type Page } from '@playwright/test'

import { newClient, ORIGIN } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium, lapsePremium } from './fixtures/cuentas-premium'
import { seedChecklists } from './seed/checklists.ts'

// El personaje activo (PREM-1, S7, S23; DESIGN.md, Character switcher). Con Premium y dos
// personajes, la cabecera de la checklist dice de quién es el progreso y deja cambiarlo; cada uno
// guarda lo suyo. Sin Premium, el personaje que no es el más antiguo se ve pero no se marca.

const url = `/${seedChecklists.nebuloso.slug}`
const chip = (page: Page) => page.locator('.ck-chip')
const firstQuest = (page: Page) => page.locator('[data-q-hit]').first()

test('con Premium se cambia de personaje desde la checklist y cada uno guarda lo suyo', async ({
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

  // La lista llega con la cuenta en esta misma carga: sin recargar.
  await page.goto(url)
  await expect(page.locator('.ck-who__l')).toHaveText('Progreso de')
  await expect(chip(page)).toHaveText('Lin')
  await firstQuest(page).click()
  await expect(firstQuest(page)).toHaveAttribute('aria-pressed', 'true')

  // La lista se abre por encima de la ventana de la checklist: el clic llega a Kiwi.
  await chip(page).click()
  await page.getByRole('radio', { name: /Kiwi/ }).click()
  await expect(page.locator('.toast[data-visible]')).toHaveText('Ahora ves el progreso de Kiwi.')
  await expect(chip(page)).toHaveText('Kiwi')
  await expect(firstQuest(page)).toHaveAttribute('aria-pressed', 'false')

  // Premium terminado: Kiwi se ve, no se marca, y se ofrece volver a Lin con lo suyo.
  await lapsePremium(email)
  await page.reload()
  const lock = page.locator('[data-ck-who-lock] button')
  await expect(lock).toHaveAccessibleName(
    'Sin Premium puedes ver el progreso de Kiwi, pero no marcar nada.',
  )
  await firstQuest(page).click()
  const toast = page.locator('.toast[data-visible]')
  await expect(toast).toContainText('Sin Premium no puedes marcar con Kiwi.')
  await expect(firstQuest(page)).toHaveAttribute('aria-pressed', 'false')
  await toast.getByRole('button', { name: 'Cambiar a Lin' }).click()
  await expect(chip(page)).toHaveText('Lin')
  await expect(firstQuest(page)).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

test('con muchos personajes el menú no crece: se busca, se elige y el usado queda arriba', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const create = async (name: string) => {
    const created = await owner.post('/api/personajes', {
      data: { name, server: 'Draconiros', gender: 'm', breedId: 9 },
    })
    expect(created.status()).toBe(201)
  }
  const menu = page.locator('.acct-menu')
  const height = async () => {
    await page.goto(url)
    await expect(chip(page)).toHaveText('Lin')
    await page.locator('.acct-btn').click()
    await expect(menu.locator('.acct-now')).toBeVisible()
    return menu.evaluate((el) => (el as HTMLElement).offsetHeight)
  }

  await create('Kiwi')
  const few = await height()
  for (const name of ['Ana', 'Zoe', 'Brumario', 'Mirto', 'Tolvan', 'Nerea', 'Selene']) {
    await create(name)
  }
  await owner.dispose()
  expect(await height()).toBe(few)

  // Con el teclado: «Cambiar», el foco entra en la lista, y Escape vuelve a la fila.
  const change = menu.locator('.acct-now')
  await change.press('Enter')
  await expect(menu.getByRole('radio', { name: /Lin/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(change).toBeFocused()

  await change.click()
  // Caben varias filas aunque el menú sea bajo (aquí no hay «Seguir donde ibas»).
  const rows = menu.locator('.acct-pick__list')
  await expect.poll(() => rows.evaluate((el) => el.clientHeight)).toBeGreaterThan(260)
  await menu.getByRole('searchbox').fill('selene')
  await expect(menu.getByRole('radio')).toHaveCount(1)
  await menu.getByRole('radio', { name: /Selene/ }).click()
  await expect(chip(page)).toHaveText('Selene')
  // La escena sigue abierta, con el personaje nuevo y su cara marcada; se cierra con Escape.
  await expect(change).toContainText('Selene')
  await expect(menu.getByRole('button', { name: /^Selene/, pressed: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()

  // El selector de la checklist lleva la misma lista, también con tope de altura.
  await chip(page).click()
  const pop = page.locator('.ck-who__pop')
  await expect(pop.locator('.who-group')).toHaveText(['Recientes', 'Los demás'])
  await expect(pop.getByRole('radio').nth(0)).toContainText('Selene')
  await expect(pop.getByRole('radio').nth(1)).toContainText('Lin')
  const list = await pop
    .locator('.ck-who__list')
    .evaluate((el) => [el.clientHeight, el.scrollHeight] as const)
  expect(list[0]).toBeLessThan(list[1])
  await context.close()
})

// El tope de una cuenta (SA-10), en ordenador y en móvil. Los personajes se fingen en /api/me: aquí
// solo se mira la lista.
test('con 99 personajes la lista se pliega por servidor y ninguna fila pisa a otra', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  const servers = ['Draconiros', 'Dakal', 'Imagiro', 'Mikhal', 'Orukam', 'Tal Kasha']
  const profiles = Array.from({ length: 99 }, (_, i) => ({
    id: `p${i}`,
    name: i % 2 ? `Xhelmyria-la-Sombría-de-Bonta-${i}` : `Lin-${i}`,
    server: servers[i % 6],
    isDefault: i === 40,
    breedId: 9,
    gender: 'm',
    head: '/img/game/cabezas/ocra-hombre.webp',
    readOnly: false,
  }))
  await page.route('**/api/me', async (route) => {
    const response = await route.fetch()
    const me = await response.json()
    await route.fulfill({ response, json: { ...me, premium: true, plan: 'premium', profiles } })
  })
  const list = page.locator('.acct-pick__list')
  /** Cuántas filas a la vista empiezan antes de que acabe la anterior, en su misma columna. */
  const overlaps = () =>
    list.evaluate((el) => {
      const boxes = [...el.querySelectorAll('.acct-char')]
        .filter((row) => !row.closest('details:not([open])'))
        .map((row) => row.getBoundingClientRect())
      return boxes.filter((a) =>
        boxes.some((b) => a.left === b.left && b.top > a.top && b.top < a.bottom - 0.5),
      ).length
    })
  /** Los nombres que se salen de su fila. */
  const spills = () =>
    list.evaluate(
      (el) =>
        [...el.querySelectorAll<HTMLElement>('.acct-char')].filter(
          (row) => row.scrollHeight > row.clientHeight + 1,
        ).length,
    )

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto(url)
    await page.locator('.acct-btn').click()
    await page.getByRole('button', { name: 'Ver todos tus personajes' }).click()
    const folds = list.locator('details')
    await expect(folds).toHaveCount(6)
    await expect(list.getByRole('radio')).toHaveCount(1)

    // Uno abierto a la vez, y sube al principio de la lista.
    await folds.nth(1).locator('summary').click()
    await expect(folds.nth(1)).toHaveAttribute('open')
    await folds.nth(4).locator('summary').click()
    await expect(folds.nth(1)).not.toHaveAttribute('open')
    await expect
      .poll(() =>
        folds
          .nth(4)
          .evaluate((el: HTMLElement) => Math.abs(el.offsetTop - el.parentElement!.scrollTop)),
      )
      .toBeLessThan(2)
    expect(await overlaps()).toBe(0)
    expect(await spills()).toBe(0)

    // Buscar con la lista bajada enseña los resultados desde el primero.
    await page.locator('.acct-pick').getByRole('searchbox').fill('ocra dakal')
    await expect(list.getByRole('radio')).toHaveCount(17)
    expect(await list.evaluate((el) => el.scrollTop)).toBe(0)
    expect(await overlaps()).toBe(0)
    expect(await spills()).toBe(0)
  }
  await context.close()
})

// Un móvil en horizontal: el panel medía más que la pantalla y no dejaba bajar hasta el final.
test('en una pantalla baja se llega al final del menú y de la lista de personajes', async ({
  playwright,
  browser,
}) => {
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await owner.dispose()
  expect(created.status()).toBe(201)

  const menu = page.locator('.acct-menu')
  // Las dos disposiciones: tres columnas y, por debajo de 75rem, una debajo de otra.
  for (const viewport of [
    { width: 1280, height: 420 },
    { width: 844, height: 390 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto(url)
    await expect(chip(page)).toHaveText('Lin')
    await page.locator('.acct-btn').click()
    const change = menu.locator('.acct-now')
    await expect(change).toBeVisible()
    // Entera, salvo la fracción de píxel que deja el redondeo del desplazamiento.
    const whole = { ratio: 0.99 }
    const bottom = () => menu.evaluate((el) => el.getBoundingClientRect().bottom)
    await expect.poll(bottom).toBeLessThanOrEqual(viewport.height)
    for (const row of [
      menu.getByRole('link', { name: 'Resumen y ajustes' }),
      menu.getByRole('button', { name: 'Cerrar sesión' }),
    ]) {
      await row.scrollIntoViewIfNeeded()
      await expect(row).toBeInViewport(whole)
    }

    await change.click()
    await expect(menu.getByRole('radio', { name: /Lin/ })).toBeFocused()
    await expect.poll(bottom).toBeLessThanOrEqual(viewport.height)
    for (const row of [
      menu.getByRole('radio', { name: /Kiwi/ }),
      menu.getByRole('link', { name: 'Tus personajes' }),
    ]) {
      await row.scrollIntoViewIfNeeded()
      await expect(row).toBeInViewport(whole)
    }
  }
  await context.close()
})

// Lo que pinta el selector se descarga aparte (character-chip.ts) y puede tardar: su sitio ya está,
// con su alto, y al llegar no mueve la página. En el móvil el botón es más alto (44 px).
for (const { name, viewport, hasTouch } of [
  { name: 'en el escritorio', viewport: { width: 1280, height: 900 }, hasTouch: false },
  { name: 'en el móvil', viewport: { width: 390, height: 844 }, hasTouch: true },
]) {
  test(`${name}, el selector que llega tarde no mueve la página`, async ({
    playwright,
    browser,
  }) => {
    test.setTimeout(90_000)
    // Con el service worker puesto, la descarga podría no pasar por page.route.
    const member = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
    await grantPremium(member.email)
    const owner = await newClient(playwright, { cookie: member.cookie })
    const created = await owner.post('/api/personajes', {
      data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
    })
    await owner.dispose()
    expect(created.status()).toBe(201)
    const context = await browser.newContext({
      baseURL: ORIGIN,
      serviceWorkers: 'block',
      viewport,
      hasTouch,
      isMobile: hasTouch,
      storageState: await member.context.storageState(),
    })
    await member.context.close()

    // `below`: lo primero que hay debajo del sitio. `ready`: la isla ya pintó lo suyo.
    for (const { path, below, ready } of [
      { path: '/metalogros', below: '.combo', ready: '.mt-sum__t' },
      { path: '/planificador', below: '.plan-hint', ready: '.ck-who' },
      { path: url, below: '.ck-win', ready: '.ck-who' },
    ]) {
      const page = await context.newPage()
      let arrive = () => {}
      const held = new Promise<void>((resolve) => (arrive = resolve))
      let asked = 0
      // Sin el botón del grupo, que llega por su lado a la misma fila.
      await page.route('**/api/grupos*', (route) => route.abort())
      await page.route('**/_next/static/chunks/*.js', async (route) => {
        const response = await route.fetch()
        if ((await response.text()).includes('ck-chip__n')) {
          asked += 1
          await held
        }
        await route.fulfill({ response })
      })
      // Lo retenido también retiene el `load` de la página.
      await page.goto(path, { waitUntil: 'commit' })
      await expect.poll(() => asked, `${path} pide el selector`).toBe(1)
      await expect(page.locator(ready).first()).toBeAttached()
      await page.evaluate(() => document.fonts.ready)
      const top = () =>
        page
          .locator(below)
          .first()
          .evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
      const before = await top()
      await expect(chip(page)).toHaveCount(0)

      arrive()
      await expect(chip(page)).toHaveText('Lin')
      expect.soft(Math.abs((await top()) - before), `${path} no se mueve`).toBeLessThan(1)
      await page.close()
    }
    await context.close()
  })
}
