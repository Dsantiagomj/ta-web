import { expect, test, type Page } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium, lapsePremium } from './fixtures/cuentas-premium'
import { seedGuide } from './seed/guides'

// Las notas en los pasos (PREM-12; DESIGN.md, Quest notes) contra el servidor con las cuentas
// encendidas. La guía es ISR: lleva `data-step` en cada paso y el hueco oculto de las notas; la
// isla llega con el menú de la cuenta y solo con sesión.
const GUIDE = `/${seedGuide.slug}`
const firstStep = (page: Page) => page.locator('li.qstep').first()
const notesSlot = (page: Page) => page.locator('[data-notes]')

test('sin cuenta: los pasos llevan su clave y no hay notas', async ({ page }) => {
  await page.goto(`${ORIGIN}${GUIDE}`)
  await expect(firstStep(page)).toHaveAttribute('data-step', /^[0-9a-f]{24}$/)
  await expect(notesSlot(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Añadir nota' })).toHaveCount(0)
})

test('con cuenta gratis: una línea con candado bajo la cabecera', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(GUIDE)
  await expect(notesSlot(page)).toContainText(
    'Con Premium te dejas notas en cada paso, solo para ti.',
  )
  await expect(notesSlot(page).getByRole('link', { name: 'Ver Premium' })).toHaveAttribute(
    'href',
    '/premium',
  )
  await expect(page.getByRole('button', { name: 'Añadir nota' })).toHaveCount(0)
  await context.close()
})

test('con Premium: la nota de un paso se guarda, sigue al volver y se borra; sin Premium solo se lee', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(GUIDE)

  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  const field = firstStep(page).getByLabel('Tu nota · Lin')
  await expect(field).toBeFocused()
  await field.fill('Emmy está en la segunda planta.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page)).toContainText('Emmy está en la segunda planta.')

  await page.reload()
  await expect(firstStep(page)).toContainText('Emmy está en la segunda planta.')
  await firstStep(page).getByRole('button', { name: 'Borrar' }).click()
  await expect(firstStep(page).getByRole('button', { name: 'Añadir nota' })).toBeFocused()
  await page.reload()
  await expect(firstStep(page).getByRole('button', { name: 'Añadir nota' })).toBeVisible()
  await expect(firstStep(page)).not.toContainText('Emmy está en la segunda planta.')

  // Premium terminado: la nota se sigue leyendo, con su candado, y no se cambia.
  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  await firstStep(page).getByLabel('Tu nota · Lin').fill('Llevar pociones.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page)).toContainText('Llevar pociones.')
  await lapsePremium(email)
  await page.reload()
  await expect(firstStep(page)).toContainText('Llevar pociones.')
  await expect(
    firstStep(page).getByRole('button', {
      name: 'Bloqueado: sin Premium puedes leer tus notas, pero no cambiarlas.',
    }),
  ).toBeVisible()
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toHaveCount(0)
  await context.close()
})
