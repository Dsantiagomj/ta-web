import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'

// PROG-9 (S15): un personaje por miembro, que se renombra en /cuenta/personaje. Contra el
// servidor de producción con las cuentas encendidas.

test.describe('/cuenta/personaje', () => {
  test('cambiar el nombre se queda tras recargar y lo ve /api/me', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')

    await expect(
      page.getByRole('main').getByRole('heading', { level: 3, name: 'Principal' }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Personaje' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await page.getByRole('button', { name: 'Cambiar nombre' }).click()
    const input = page.getByLabel('Nombre del personaje')
    await expect(input).toBeFocused()
    await input.fill('  Ayla la Sram ')
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(
      page.getByRole('main').getByRole('heading', { level: 3, name: 'Ayla la Sram' }),
    ).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Nombre guardado.')
    await expect(page.getByRole('button', { name: 'Cambiar nombre' })).toBeFocused()

    await page.reload()
    await expect(
      page.getByRole('main').getByRole('heading', { level: 3, name: 'Ayla la Sram' }),
    ).toBeVisible()

    const client = await newClient(playwright, { cookie })
    const me = await (await client.get('/api/me')).json()
    expect(me.profiles.map((p: { name: string }) => p.name)).toEqual(['Ayla la Sram'])
    await client.dispose()
    await context.close()
  })

  test('un nombre vacío se rechaza, avisa y conserva el formulario', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Cambiar nombre' }).click()
    await page.getByLabel('Nombre del personaje').fill('   ')
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(page.getByRole('main').getByRole('alert')).toContainText('entre 1 y 40')
    await expect(page.getByLabel('Nombre del personaje')).toHaveAttribute('aria-invalid', 'true')
    await page.reload()
    await expect(
      page.getByRole('main').getByRole('heading', { level: 3, name: 'Principal' }),
    ).toBeVisible()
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
    await expect(page.getByRole('main').getByRole('heading', { level: 3 })).toBeVisible()
    // Axe mide el color con la opacidad del momento: se espera a que acaben las animaciones.
    const scan = async () => {
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
            .map((a) => a.finished),
        ),
      )
      return new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    }

    expect((await scan()).violations).toEqual([])
    await page.getByRole('button', { name: 'Cambiar nombre' }).click()
    await expect(page.getByLabel('Nombre del personaje')).toBeVisible()
    expect((await scan()).violations).toEqual([])
    await context.close()
  })
})
