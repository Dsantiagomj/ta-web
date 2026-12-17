import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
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
  await expect(page.locator('.acct-toast')).toHaveText('Ahora ves el progreso de Kiwi.')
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
  const toast = page.locator('[data-ck-toast]')
  await expect(toast).toContainText('Sin Premium no puedes marcar con Kiwi.')
  await expect(firstQuest(page)).toHaveAttribute('aria-pressed', 'false')
  await toast.getByRole('button', { name: 'Cambiar a Lin' }).click()
  await expect(chip(page)).toHaveText('Lin')
  await expect(firstQuest(page)).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})
