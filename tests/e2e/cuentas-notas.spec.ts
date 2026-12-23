import { expect, test, type Page } from '@playwright/test'

import { ORIGIN, newClient } from './fixtures/cuentas-api'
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

test('con cuenta gratis: ninguna línea de notas; el único mensaje es el del final de la guía', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(GUIDE)
  await expect(page.locator('#fin .qfin__lock')).toContainText(
    'También guardarla sin conexión y las notas.',
  )
  await expect(notesSlot(page)).toBeHidden()
  await expect(page.getByText('Con Premium te dejas notas en cada paso')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Añadir nota' })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Dejar una nota para la próxima vez' }),
  ).toHaveCount(0)
  await context.close()
})

test('con Premium: «Dejar una nota para la próxima vez» en el final y la nota de la guía se lee arriba', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(GUIDE)
  const end = page.locator('#fin')
  await end.getByRole('button', { name: 'Dejar una nota para la próxima vez' }).click()
  await end.getByRole('textbox').fill('Hacerla con Kiwi.')
  await end.getByRole('button', { name: 'Guardar' }).click()
  await expect(notesSlot(page)).toContainText('Hacerla con Kiwi.')
  await expect(end.getByRole('button', { name: 'Dejar una nota para la próxima vez' })).toHaveCount(
    0,
  )
  await notesSlot(page).getByRole('button', { name: 'Borrar' }).click()
  await expect(
    end.getByRole('button', { name: 'Dejar una nota para la próxima vez' }),
  ).toBeVisible()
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
  const field = firstStep(page).getByLabel('Tu nota')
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
  await firstStep(page).getByLabel('Tu nota').fill('Llevar pociones.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  // «Editar» sale cuando el servidor ya la guardó. El texto no basta: también está en el campo
  // donde se escribe, y quitar el Premium antes de que llegue la petición la rechaza (403).
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toBeVisible()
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

// La petición de guardar sigue aunque la página se vaya (`keepalive`): antes, cerrar la pestaña
// justo después de «Guardar» o de «Borrar» la cortaba y el cambio se perdía sin avisar.
test('cerrar la pestaña justo después de «Guardar» o «Borrar» no pierde el cambio', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(GUIDE)
  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  await firstStep(page).getByLabel('Tu nota').fill('Emmy está en la segunda planta.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await page.close()

  const again = await context.newPage()
  /** Lo guardado en la cuenta: la petición puede terminar después de cerrar la pestaña. */
  const saved = async () => {
    await again.goto(GUIDE)
    const buttons = firstStep(again).locator('.nt').getByRole('button')
    await buttons.first().waitFor()
    return firstStep(again).locator('.nt__txt').allTextContents()
  }
  await expect.poll(saved).toEqual(['Emmy está en la segunda planta.'])

  await firstStep(again).getByRole('button', { name: 'Borrar' }).click()
  await again.close()
  const last = await context.newPage()
  await expect
    .poll(async () => {
      await last.goto(GUIDE)
      await firstStep(last).locator('.nt').getByRole('button').first().waitFor()
      return firstStep(last).getByRole('button', { name: 'Añadir nota' }).count()
    })
    .toBe(1)
  await context.close()
})

test('la nota es de la cuenta: con otro personaje es la misma, y se cambia igual', async ({
  playwright,
  browser,
}) => {
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await owner.dispose()
  expect(created.status()).toBe(201)

  await page.goto(GUIDE)
  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  await firstStep(page).getByLabel('Tu nota').fill('Escrita con Lin.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toBeVisible()

  // Se cambia a Kiwi en el menú de la cuenta, sin salir de la guía: la nota sigue y no se vuelve a
  // pedir.
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/notas')) asked.push(request.url())
  })
  const menu = page.locator('.acct-menu')
  await page.locator('.acct-btn').click()
  await menu.locator('.acct-now').click()
  await menu.getByRole('radio', { name: /Kiwi/ }).click()
  await expect(page.locator('.acct-toast')).toContainText('Kiwi')
  await expect(firstStep(page)).toContainText('Escrita con Lin.')
  await firstStep(page).getByRole('button', { name: 'Editar' }).click()
  expect(asked).toEqual([])
  await firstStep(page).getByLabel('Tu nota').fill('Cambiada con Kiwi.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toBeVisible()
  await page.reload()
  await expect(firstStep(page)).toContainText('Cambiada con Kiwi.')
  await expect(firstStep(page)).not.toContainText('Escrita con Lin.')
  await context.close()
})
