import { expect, test } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'

// La cabecera con las cuentas abiertas a todos (modo `on`) y sin sesión: el «Entrar» del
// servidor (DESIGN.md, Header account button). A 390px la palabra hacía que la fila se
// saliera 35px; bajo 48rem es un círculo de 40px con un icono y el mismo nombre accesible.

test('a 390px «Entrar» es un círculo de 44px y la cabecera no desborda', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${ORIGIN}/`)
  const signIn = page.getByRole('banner').getByRole('link', { name: 'Entrar', exact: true })
  await expect(signIn).toBeVisible()
  await expect(signIn).toHaveAttribute('href', '/entrar')
  const box = await signIn.boundingBox()
  expect(box?.width).toBeCloseTo(44, 0)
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

test('Herramientas reúne lo de jugar en el orden del pie, y dice qué pide cada cosa', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ORIGIN}/`)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Herramientas', exact: true }).click()
  const footer = page.getByRole('contentinfo')
  const panel = page.locator('#menu-comunidad')
  const tools = [
    '/planificador',
    '/juegos',
    '/tablero',
    '/intercambios',
    '/#t-overlay',
    '/#t-import',
  ]
  expect(
    await panel.locator('.sc-tools a').evaluateAll((all) => all.map((a) => a.getAttribute('href'))),
  ).toEqual(tools)
  await expect(panel.locator('.sc-tools small')).toHaveText([
    'Premium',
    'Gratis',
    'Cuenta gratis',
    'Cuenta gratis',
    'Premium',
    'Premium',
  ])
  // El Planificador lleva los tres huevos de «Navegación».
  await expect(panel.locator('.sc-tools__eggs img')).toHaveCount(3)
  // Con las cuentas encendidas, la mano de cartas lleva también lo que las necesita.
  const cards = footer.getByRole('navigation', { name: '¿A dónde vas ahora?' })
  expect(
    await cards.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
  ).toEqual(['/metalogros', '/guias-dofus', '/checklists', '/almanax', ...tools])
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

test('el menú del móvil invita a crear la cuenta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${ORIGIN}/`)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Menú' }).click()
  const sheet = page.getByRole('dialog', { name: 'Menú' })
  await expect(sheet.getByRole('link', { name: 'Crear cuenta gratis' })).toHaveAttribute(
    'href',
    '/entrar/registro',
  )
  await expect(sheet.getByRole('link', { name: 'Entrar', exact: true })).toHaveAttribute(
    'href',
    '/entrar',
  )
})

test('desde 1200px la cabecera con «Entrar» no se pisa ni desborda', async ({ page }) => {
  await page.goto(`${ORIGIN}/`)
  for (const width of [1200, 1280, 1366, 1399, 1400, 1440, 1536]) {
    await page.setViewportSize({ width, height: 900 })
    // «Entrar» acaba en el margen de la página: con una pieza de más, la fila se salía sin desbordar.
    const over = await page.locator('.site-hdr__act').evaluate((act) => {
      const row = act.parentElement!
      const margin = parseFloat(getComputedStyle(row).paddingRight)
      return (
        act.lastElementChild!.previousElementSibling!.getBoundingClientRect().right -
        (row.getBoundingClientRect().right - margin)
      )
    })
    expect(over, `${width}px`).toBeLessThanOrEqual(0.5)
    const [nav, actions] = await Promise.all(
      ['.site-nav', '.site-hdr__act'].map(
        async (selector) => (await page.locator(selector).boundingBox())!,
      ),
    )
    expect(nav.x + nav.width, `${width}px`).toBeLessThanOrEqual(actions.x - 8)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
})
