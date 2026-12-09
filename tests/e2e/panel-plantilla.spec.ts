import { expect, test } from '@playwright/test'

import { logInPanel, releaseLocks } from './panel-helpers.ts'
import { E2E_PANEL_USER_5 } from './seed/guides.ts'

// Una guía de misión nueva trae 15 pasos con un texto y dos capturas, para pegar lo que Torre
// prepara antes. El borrador los guarda; al publicar, los huecos vacíos se quitan y el panel
// no se queja de las capturas sin elegir. Crea su propia guía y la borra al acabar.

let userId: number

test.beforeEach(async ({ page }) => {
  userId = await logInPanel(page, E2E_PANEL_USER_5)
})

test.afterEach(async ({ page }) => {
  await releaseLocks(page, userId)
})

// Las filas de primer nivel del cuerpo; las de dentro de un paso empiezan por «body.N.».
const stepRows = '[id^="body-row-"]'

test('una guía de misión nueva trae los pasos y publica sin los vacíos', async ({ page }) => {
  const slug = `prueba-plantilla-pasos-${Date.now()}`
  let id: string | undefined
  try {
    await page.goto('/admin/collections/quest-guides/create')
    await expect(page.locator(stepRows)).toHaveCount(15)
    await page.locator('#field-title').fill('Plantilla de pasos')
    await page.locator('#field-slug').fill(slug)

    await page.getByRole('button', { name: 'Guardar borrador' }).click()
    await page.waitForURL(/\/admin\/collections\/quest-guides\/\d+/)
    id = page.url().match(/quest-guides\/(\d+)/)![1]
    const draft = await (
      await page.request.get(`/api/quest-guides/${id}?draft=true&depth=0`)
    ).json()
    expect(draft.body).toHaveLength(15)
    expect(draft.body[0].body.map((block: { blockType: string }) => block.blockType)).toEqual([
      'richText',
      'image',
      'image',
    ])

    const saved = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/quest-guides/${id}`) &&
        response.request().method() === 'PATCH',
    )
    await page.getByRole('button', { name: 'Publicar cambios', exact: true }).click()
    expect((await saved).ok()).toBe(true)
    const published = await (await page.request.get(`/api/quest-guides/${id}?depth=0`)).json()
    expect(published._status).toBe('published')
    expect(published.body).toEqual([])

    await page.reload()
    await expect(page.locator('#field-title')).toHaveValue('Plantilla de pasos')
    await expect(page.locator(stepRows)).toHaveCount(0)
  } finally {
    if (id) await page.request.delete(`/api/quest-guides/${id}`)
  }
})
