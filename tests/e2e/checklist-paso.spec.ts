import { expect, test } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'

// Un paso suelto de una checklist: su página para quien navega sin JavaScript y el trozo de HTML
// que pide la isla al abrirlo.

const neb = seedChecklists.nebuloso
const url = `/${neb.slug}/paso/2`

test.describe('la página de un paso sin JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('enseña el paso entero y enlaza la checklist y los pasos de al lado', async ({ page }) => {
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: neb.title })).toBeVisible()
    await expect(page.locator('#paso-2')).toBeVisible()
    await expect(page.locator('#paso-2 .coord').first()).toBeVisible()
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`/${neb.slug}$`),
    )
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)

    await page.locator('.ck-foot a', { hasText: 'Paso siguiente' }).click()
    await expect(page).toHaveURL(new RegExp(`/${neb.slug}/paso/3$`))
    await page.locator('.crumbs').getByRole('link', { name: neb.title }).click()
    await expect(page).toHaveURL(new RegExp(`/${neb.slug}$`))
  })

  test('un paso que no existe es un 404', async ({ page }) => {
    for (const path of ['99', '0', '02', 'x']) {
      const response = await page.goto(`/${neb.slug}/paso/${path}`)
      expect(response?.status(), path).toBe(404)
    }
  })
})

test('con JavaScript, la página de un paso lleva a la checklist con ese paso abierto', async ({
  page,
}) => {
  await page.goto(url)
  await expect(page).toHaveURL(new RegExp(`/${neb.slug}#paso-2$`))
  await expect(page.locator('#paso-2')).toBeAttached()
})

test('un paso que no existe es un 404 que nadie guarda, y el borrador pide sesión del panel', async ({
  request,
}) => {
  for (const path of [`${neb.slug}/no-existe`, 'no-existe/x', `${neb.slug}/x?vista-previa=1`]) {
    const response = await request.get(`/api/pasos/${path}`)
    expect(response.status(), path).toBe(404)
    expect(response.headers()['cache-control'], path).toBe('private, no-store')
  }
})
