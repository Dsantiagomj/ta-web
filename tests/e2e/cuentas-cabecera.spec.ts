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
