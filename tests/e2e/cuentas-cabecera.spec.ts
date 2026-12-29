import { expect, test } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'

// La cabecera con las cuentas abiertas a todos (modo `on`) y sin sesión: el «Entrar» del
// servidor (DESIGN.md, Header account button). A 390px la palabra hacía que la fila se
// saliera 35px; bajo 48rem es un círculo de 40px con un icono y el mismo nombre accesible.

test('a 390px «Entrar» es un círculo de 40px y la cabecera no desborda', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${ORIGIN}/`)
  const signIn = page.getByRole('banner').getByRole('link', { name: 'Entrar', exact: true })
  await expect(signIn).toBeVisible()
  await expect(signIn).toHaveAttribute('href', '/entrar')
  const box = await signIn.boundingBox()
  expect(box?.width).toBeCloseTo(40, 0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('en escritorio «Entrar» sigue siendo la palabra', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ORIGIN}/`)
  const signIn = page.getByRole('banner').getByRole('link', { name: 'Entrar', exact: true })
  await expect(signIn).toBeVisible()
  expect((await signIn.boundingBox())?.width).toBeGreaterThan(56)
  expect(await signIn.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none')
})

test('Comunidad lleva al Tablero y al Intercambio de almas, también desde el pie', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ORIGIN}/`)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Comunidad', exact: true }).click()
  const footer = page.getByRole('contentinfo')
  for (const [name, href] of [
    ['Tablero', '/tablero'],
    ['Intercambio de almas', '/intercambios'],
  ] as const) {
    const card = page.locator('#menu-comunidad').getByRole('link', { name: new RegExp(`^${name}`) })
    await expect(card).toHaveAttribute('href', href)
    await expect(footer.getByRole('link', { name })).toHaveAttribute('href', href)
  }
  // Con las cuentas encendidas, la mano de cartas lleva también lo que las necesita.
  const cards = footer.getByRole('navigation', { name: '¿A dónde vas ahora?' })
  expect(
    await cards.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
  ).toEqual([
    '/metalogros',
    '/guias-dofus',
    '/checklists',
    '/almanax',
    '/planificador',
    '/juegos',
    '/tablero',
    '/intercambios',
    '/#t-overlay',
    '/#t-import',
  ])
})

test('las cartas de «Encima del juego» y de la importación abren su pestaña en la portada', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ORIGIN}/novedades`)
  const card = (name: RegExp) => page.getByRole('contentinfo').getByRole('link', { name })
  await card(/^Encima del juego/).click()
  await expect(page).toHaveURL(`${ORIGIN}/#t-overlay`)
  await expect(page.locator('#tl-overlay')).toHaveAttribute('aria-selected', 'true')
  // Ya en la portada, sin cargarla otra vez.
  await card(/^Importar desde Dofus/).click()
  await expect(page.locator('#tl-import')).toHaveAttribute('aria-selected', 'true')
})

test('el panel de Dofus lleva al Planificador, por encima de todas las guías', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ORIGIN}/`)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Dofus', exact: true }).click()
  const panel = page.locator('#menu-dofus')
  const planner = panel.getByRole('link', { name: 'Planificador' })
  await expect(planner).toHaveAttribute('href', '/planificador')
  await expect(planner.locator('img')).toHaveCount(3)
  const title = planner.locator('.feat__t')
  expect(await title.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Lexend/)
  const guides = panel.getByRole('link', { name: 'Ver todas las guías de Dofus' })
  const [a, b] = [(await planner.boundingBox())!, (await guides.boundingBox())!]
  expect(b.y - a.y - a.height).toBeGreaterThanOrEqual(8)
})

test('el botón del panel de Dofus se ve sin desplazarlo, y no tapa el Planificador', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 400 })
  await page.goto(`${ORIGIN}/`)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Dofus', exact: true }).click()
  const panel = page.locator('#menu-dofus')
  expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(40)
  const guides = panel.getByRole('link', { name: 'Ver todas las guías de Dofus' })
  await expect(guides).toBeInViewport({ ratio: 1 })
  // Con el teclado, lo que recibe el foco no queda debajo de él.
  const planner = panel.getByRole('link', { name: 'Planificador' })
  await planner.focus()
  const [card, button] = [(await planner.boundingBox())!, (await guides.boundingBox())!]
  expect(card.y + card.height).toBeLessThanOrEqual(button.y)
  await expect(guides).toBeInViewport({ ratio: 1 })
})

test('al abrir Dofus en el menú, las guías y el Planificador ya se ven', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 340 })
  await page.goto(`${ORIGIN}/`)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Menú' }).click()
  const sheet = page.getByRole('dialog', { name: 'Menú' })
  await sheet.getByRole('button', { name: /^Dofus/ }).click()
  const guides = sheet.getByRole('link', { name: 'Ver todas las guías de Dofus' })
  const planner = sheet.getByRole('link', { name: 'Planificador' })
  await expect(guides).toBeInViewport({ ratio: 1 })
  await expect(planner).toBeInViewport({ ratio: 1 })
  // Pegados al borde cuando la tarjeta termina de abrirse: nada asoma por debajo.
  const row = sheet.locator('.dofus-actions')
  await expect
    .poll(async () => {
      const box = (await row.boundingBox())!
      return Math.round(box.y + box.height)
    })
    .toBe(340)
  // Al bajar siguen ahí, debajo del último Dofus.
  const egg = sheet.locator('.art-grid > li').last()
  await egg.scrollIntoViewIfNeeded()
  await expect(planner).toBeInViewport({ ratio: 1 })
  const [last, button] = [(await egg.boundingBox())!, (await planner.boundingBox())!]
  expect(last.y + last.height).toBeLessThanOrEqual(button.y)
})

test('desde 1200px la cabecera con «Entrar» no se pisa ni desborda', async ({ page }) => {
  await page.goto(`${ORIGIN}/`)
  for (const width of [1200, 1240, 1280, 1366, 1440, 1535, 1536]) {
    await page.setViewportSize({ width, height: 900 })
    const [nav, pill, actions] = await Promise.all(
      ['.site-nav', '.spill', '.site-hdr__act'].map(
        async (selector) => (await page.locator(selector).boundingBox())!,
      ),
    )
    expect(nav.x + nav.width, `${width}px`).toBeLessThanOrEqual(pill.x)
    expect(pill.x + pill.width, `${width}px`).toBeLessThanOrEqual(actions.x)
    // «Buscar» se lee siempre entero; el atajo sale desde que cabe a su lado.
    const label = page.locator('.spill > span')
    expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth), `${width}px`).toBe(0)
    // A 1240px depende de lo que ocupe la barra de desplazamiento.
    if (width !== 1240)
      await expect(page.locator('.spill kbd')).toBeVisible({ visible: width > 1240 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
})
