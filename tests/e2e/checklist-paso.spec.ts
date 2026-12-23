import { expect, test, type Page } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'
import { E2E_PANEL_USER_8 } from './seed/guides.ts'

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
    await expect(page.locator('article#paso-2')).toBeVisible()
    await expect(page.locator('article#paso-2 .coord').first()).toBeVisible()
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
  await expect(page.locator('article#paso-2')).toBeVisible()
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

test('el trozo de un paso publicado es HTML que guarda la CDN; el de un borrador, solo con sesión y en ninguna caché', async ({
  page,
  playwright,
  baseURL,
}) => {
  const fragment = page.waitForResponse((response) => response.url().includes('/api/pasos/'))
  await page.goto(`/${neb.slug}#paso-2`)
  const published = await fragment
  expect(published.status()).toBe(200)
  expect(published.headers()['content-type']).toMatch(/^text\/html/)
  expect(published.headers()['cache-control']).toMatch(/^public, .*s-maxage=/)
  expect(published.headers()['x-robots-tag']).toBe('noindex')

  const login = await page.request.post('/api/users/login', { data: E2E_PANEL_USER_8 })
  expect(login.ok()).toBe(true)
  const draft = page.waitForResponse((response) => response.url().includes('/api/pasos/'))
  await page.goto(`/vista-previa/${seedChecklists.silvestre.slug}#paso-2`)
  const preview = await draft
  expect(preview.status()).toBe(200)
  expect(preview.headers()['cache-control']).toBe('private, no-store')

  const visitor = await playwright.request.newContext({ baseURL })
  expect((await visitor.get(preview.url())).status()).toBe(404)
  // Sin sesión, la vista previa de algo publicado lee lo publicado, y tampoco se guarda.
  const signedOut = await visitor.get(`${published.url()}&vista-previa=1`)
  expect(signedOut.status()).toBe(200)
  expect(signedOut.headers()['cache-control']).toBe('private, no-store')
  await visitor.dispose()
})

test.describe('mientras llega un paso', () => {
  const hold = (page: Page) => page.locator('.ck-hold')
  const isStep = (request: { url(): string }) => request.url().includes('/api/pasos/')

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`enseña su esqueleto y, si falla, «Reintentar» (${viewport.width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      let answer!: (ok: boolean) => void
      const answered = new Promise<boolean>((resolve) => (answer = resolve))
      let first = true
      await page.route(/\/api\/pasos\//, async (route) => {
        if (!first) return route.continue()
        first = false
        return (await answered) ? route.continue() : route.abort()
      })
      await page.goto(`/${neb.slug}#paso-3`)
      await expect(hold(page)).toBeVisible()
      await expect(
        page.getByRole('status').filter({ hasText: 'Cargando el paso 3' }),
      ).toBeAttached()
      await expect(page.locator('article#paso-1')).toBeHidden()

      answer(false)
      await expect(page.getByRole('alert').filter({ hasText: 'paso 3' })).toBeVisible()
      await page.getByRole('button', { name: 'Reintentar' }).click()
      await expect(page.locator('article#paso-3')).toBeVisible()
      await expect(hold(page)).toBeHidden()
    })
  }

  test('sin la isla, #paso-N no mueve la página ni la lista, y el aviso sale solo', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    // El JavaScript de la página, sin los trozos que se cargan aparte: la isla nunca llega.
    await page.route(/\/_next\/static\/chunks\/.*\.js/, (route) => route.abort())
    await page.goto(`/${neb.slug}#paso-3`)
    await expect(hold(page)).toBeVisible()
    await expect(page.locator('article#paso-1')).toBeHidden()
    expect(await page.evaluate(() => scrollY)).toBe(0)
    expect(await page.locator('.ck-list').evaluate((list) => list.scrollTop)).toBe(0)
    // Un clic antes de que llegue la isla se queda en la página, con el paso en la dirección.
    await page.locator('.ck-row a[data-pick="2"]').click()
    await expect(page).toHaveURL(new RegExp(`/${neb.slug}#paso-2$`))
    await expect(hold(page).getByText('El paso no terminó de cargar.')).toHaveCSS('opacity', '1', {
      timeout: 15_000,
    })
    expect(
      await hold(page).evaluate(
        (box) =>
          box.getAnimations({ subtree: true }).filter((one) => one.playState === 'running').length,
      ),
    ).toBe(0)
  })

  test('el siguiente paso ya está pedido: se abre sin esqueleto', async ({ page }) => {
    await page.goto(`/${neb.slug}#paso-2`)
    await expect(page.locator('article#paso-2')).toBeVisible()
    await expect(page.locator('article#paso-3')).toBeAttached()
    const asked: string[] = []
    page.on('request', (request) => isStep(request) && asked.push(request.url()))
    await page.locator('.ck-row a[data-pick="3"]').click()
    await expect(page.locator('article#paso-3')).toBeVisible()
    expect(asked).toEqual([])
  })
})
