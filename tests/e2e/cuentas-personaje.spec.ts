import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { ORIGIN, newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'

// El personaje (PROG-9, S1-S5): uno por miembro, con nombre, servidor, sexo y clase, que se
// edita en /cuenta/personaje con un solo formulario y se crea la primera vez en
// /cuenta/bienvenida. Contra el servidor de producción con las cuentas encendidas.

const main = (page: Page) => page.getByRole('main')

/** Axe mide el color con la opacidad del momento: se espera a que acaben las animaciones. */
async function scan(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  )
  return new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
}

test.describe('/cuenta/personaje', () => {
  test('muestra cabeza, nombre y servidor; un solo «Editar personaje» guarda todo', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')

    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin' })).toBeVisible()
    await expect(page.locator('.mb-char__server')).toHaveText('Tal Kasha')
    await expect(main(page).getByRole('img', { name: 'Sram' })).toHaveAttribute(
      'src',
      '/img/game/cabezas/sram-mujer.webp',
    )
    await expect(page.getByRole('button', { name: 'Cambiar nombre' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Cambiar avatar' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Editar personaje' }).click()
    const name = page.getByLabel('Nombre del personaje')
    await expect(name).toBeFocused()
    await name.fill('  Lin la Ocra ')
    await page.getByLabel('Servidor').selectOption('Dakal')
    await page.getByTitle('Hombre').click()
    await main(page).getByText('Ocra', { exact: true }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin la Ocra' })).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Personaje guardado.')
    await expect(page.getByRole('button', { name: 'Editar personaje' })).toBeFocused()

    await page.reload()
    await expect(page.locator('.mb-char__server')).toHaveText('Dakal')
    await expect(main(page).getByRole('img', { name: 'Ocra' })).toHaveAttribute(
      'src',
      '/img/game/cabezas/ocra-hombre.webp',
    )

    const client = await newClient(playwright, { cookie })
    const me = await (await client.get('/api/me')).json()
    expect(me.profiles).toEqual([
      expect.objectContaining({ name: 'Lin la Ocra', server: 'Dakal', gender: 'm', breedId: 9 }),
    ])
    // La imagen de la cuenta es la cabeza del personaje mientras no suba otra (S6).
    expect(me.avatar).toBe('/img/game/cabezas/ocra-hombre.webp')
    await client.dispose()
    await context.close()
  })

  test('un nombre vacío se rechaza, avisa y conserva el formulario', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await page.getByLabel('Nombre del personaje').fill('   ')
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(main(page).getByRole('alert')).toContainText('entre 1 y 40')
    await expect(page.getByLabel('Nombre del personaje')).toHaveAttribute('aria-invalid', 'true')
    await page.reload()
    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin' })).toBeVisible()
    await context.close()
  })

  test('un rechazo del servidor lleva el foco a su campo', async ({ playwright, browser }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.route('**/api/personajes/*', (route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({ status: 400, json: { error: 'invalid_server' } })
        : route.continue(),
    )
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(main(page).getByRole('alert')).toBeVisible()
    await expect(page.getByLabel('Servidor')).toBeFocused()
    await context.close()
  })

  test('el servidor rechaza un segundo personaje con profile_limit', async ({
    playwright,
    browser,
  }) => {
    const { context, cookie } = await signedInBrowser(playwright, browser)
    const client = await newClient(playwright, { cookie })
    const response = await client.post('/api/personajes', { data: { name: 'Otro' } })
    expect(response.status()).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_limit' })
    await client.dispose()
    await context.close()
  })

  test('la pantalla pasa axe (WCAG 2.2 AA), leyendo y editando', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')
    await expect(main(page).getByRole('heading', { level: 3 })).toBeVisible()
    expect((await scan(page)).violations).toEqual([])
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await expect(page.getByLabel('Nombre del personaje')).toBeVisible()
    expect((await scan(page)).violations).toEqual([])
    await context.close()
  })

  test('el formulario cabe en un teléfono sin desbordar y Cancelar no guarda', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await main(page).getByText('Feca', { exact: true }).click()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    // Ningún nombre de clase se parte en dos líneas, con la fuente ya cargada.
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const lines = await page
      .locator('.mb-breed span')
      .evaluateAll((names) =>
        names.map((el) =>
          Math.round(
            el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
          ),
        ),
      )
    expect(lines.length).toBe(20)
    expect(lines.every((count) => count === 1)).toBe(true)
    await page.getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.getByLabel('Nombre del personaje')).toBeHidden()
    await page.reload()
    await expect(main(page).getByRole('img', { name: 'Sram' })).toBeVisible()
    await context.close()
  })
})

test.describe('/cuenta/bienvenida (S3)', () => {
  test('sin personaje lo crea con vista previa y sigue a next; luego ya no vuelve', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie } = await signedInBrowser(playwright, browser, {
      character: null,
    })
    await page.goto('/cuenta/bienvenida?next=/cuenta/privacidad')
    await expect(page.getByRole('heading', { level: 1, name: 'Crea tu personaje' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: /Secciones/ })).toHaveCount(0)
    expect((await scan(page)).violations).toEqual([])

    // Sin servidor ni clase avisa antes de mandar nada.
    await page.getByLabel('Nombre del personaje').fill('Aria')
    await page.getByRole('button', { name: 'Crear personaje' }).click()
    await expect(main(page).getByRole('alert')).toHaveText('Escoge el servidor de tu personaje.')

    await page.getByLabel('Servidor').selectOption('Salar')
    await page.getByTitle('Mujer').click()
    await main(page).getByText('Belíade', { exact: true }).click()
    const preview = page.locator('.mb-editor__preview')
    await expect(preview).toContainText('Aria')
    await expect(preview).toContainText('Salar')
    await expect(preview.locator('img')).toHaveAttribute(
      'src',
      '/img/game/cabezas/beliade-mujer.webp',
    )
    await page.getByRole('button', { name: 'Crear personaje' }).click()

    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta/privacidad')
    const client = await newClient(playwright, { cookie })
    const me = await (await client.get('/api/me')).json()
    expect(me.profiles).toEqual([
      expect.objectContaining({ name: 'Aria', server: 'Salar', gender: 'f', breedId: 21 }),
    ])
    await client.dispose()

    await page.goto('/cuenta/bienvenida?next=/cuenta/personaje')
    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta/personaje')
    await context.close()
  })

  test('sin sesión manda a /entrar y vuelve a la bienvenida', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: ORIGIN })
    const page = await context.newPage()
    await page.goto('/cuenta/bienvenida?next=/guias')
    await expect(page).toHaveURL(/\/entrar\?next=%2Fcuenta%2Fbienvenida%3Fnext%3D%252Fguias$/)
    await context.close()
  })
})
