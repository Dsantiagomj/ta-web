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
  // Con las cuentas encendidas, el Planificador sale en Explorar tras las checklists.
  await expect(footer.getByRole('navigation', { name: 'Explorar' }).getByRole('link')).toHaveText([
    'Misiones y logros',
    'Dofus',
    'Checklists',
    'Planificador',
    'Juegos',
    'Premium',
    'Novedades',
  ])
})

test('desde 1200px la cabecera con «Entrar» no se pisa ni desborda', async ({ page }) => {
  await page.goto(`${ORIGIN}/`)
  for (const width of [1200, 1399, 1400]) {
    await page.setViewportSize({ width, height: 900 })
    const [nav, pill, actions] = await Promise.all(
      ['.site-nav', '.spill', '.site-hdr__act'].map(
        async (selector) => (await page.locator(selector).boundingBox())!,
      ),
    )
    expect(nav.x + nav.width, `${width}px`).toBeLessThanOrEqual(pill.x)
    expect(pill.x + pill.width, `${width}px`).toBeLessThanOrEqual(actions.x)
    // La búsqueda no baja de lo que pide «Buscar» con su atajo.
    expect(pill.width, `${width}px`).toBeGreaterThanOrEqual(180)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
})
