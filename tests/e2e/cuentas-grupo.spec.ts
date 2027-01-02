import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium, lapsePremium } from './fixtures/cuentas-premium'
import { seedChecklists } from './seed/checklists.ts'

// Checklists en grupo (PREM-7; DESIGN.md, Checklists en grupo). Lin, con Premium, crea el grupo
// de la checklist y manda el enlace; Kiwi, con una cuenta gratis, entra con él. Cada uno marca lo
// suyo y el otro lo ve en las caras de cada paso.

const url = `/${seedChecklists.nebuloso.slug}`
const KIWI = { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 }

const groupButton = (page: Page) => page.locator('[data-gr-btn]')
const panel = (page: Page) => page.locator('.gr-panel')
const stackOf = (page: Page, n: number) => page.locator(`.ck-row[data-n="${n}"] .gr-stack`)

/** Lin crea el grupo desde la checklist y devuelve la ruta del enlace de invitación. */
async function createGroup(page: Page): Promise<string> {
  await page.goto(url)
  await expect(groupButton(page)).toContainText('Hacer en grupo')
  await groupButton(page).click()
  await expect(panel(page)).toContainText('Hacer esta checklist en grupo')
  await panel(page).getByRole('button', { name: 'Crear el grupo' }).click()
  await expect(panel(page)).toContainText('Grupo creado')
  const link = await panel(page).locator('[data-gr-url]').inputValue()
  const path = new URL(link).pathname
  expect(path).toMatch(/^\/grupo\/[A-Za-z0-9_-]{16}$/)
  await panel(page).getByRole('button', { name: 'Listo' }).click()
  return path
}

test('Lin crea el grupo, Kiwi entra gratis con el enlace y cada uno ve el avance del otro', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const owner = await signedInBrowser(playwright, browser)
  await grantPremium(owner.email)
  const invite = await createGroup(owner.page)
  await expect(groupButton(owner.page)).toHaveAccessibleName('Grupo de esta checklist: 1 persona')

  // Kiwi, sin Premium, abre el enlace: ve quién invita, elige personaje y entra.
  const guest = await signedInBrowser(playwright, browser, { character: KIWI })
  await guest.page.goto(invite)
  await expect(guest.page.getByRole('heading', { level: 1 })).toHaveText(
    'Lin te invita a hacer esta checklist en grupo',
  )
  await expect(guest.page.getByText('1 de 8 en el grupo')).toBeVisible()
  await expect(guest.page.getByRole('radio', { name: /Kiwi/ })).toBeChecked()
  // En la isla, Lin y, en el sitio libre, Kiwi.
  await expect(guest.page.locator('.gp-in img')).toHaveCount(2)
  await expect(guest.page.locator('.gp-in--free img')).toBeVisible()
  await guest.page.getByRole('button', { name: 'Unirme al grupo' }).click()
  await expect(guest.page).toHaveURL(url)
  await expect(groupButton(guest.page)).toHaveAccessibleName('Grupo de esta checklist: 2 personas')

  // Kiwi marca el paso 1 en su cuenta; Lin lo ve en las caras de ese paso.
  const saved = guest.page.waitForResponse(
    (r) => r.url().includes('/api/progress') && r.request().method() === 'POST' && r.ok(),
  )
  await guest.page.locator('[data-step-check="1"]').click()
  await saved
  await owner.page.reload()
  await expect(stackOf(owner.page, 1)).toHaveAccessibleName('Paso 1: lo hicieron 1 de 2; falta Lin')

  // El mismo enlace otra vez: ya está dentro.
  await guest.page.goto(invite)
  await expect(guest.page.getByRole('heading', { level: 1 })).toHaveText('Ya estás en este grupo')

  // Lin saca a Kiwi: Kiwi vuelve a ver «Hacer en grupo», con el candado de Premium.
  await groupButton(owner.page).click()
  await expect(panel(owner.page)).toContainText('2 de 8')
  await panel(owner.page).getByRole('button', { name: 'Sacar a Kiwi del grupo' }).click()
  await panel(owner.page).locator('[data-gr-yes]').click()
  await expect(owner.page.getByText('Kiwi ya no está en el grupo.')).toBeVisible()
  await guest.page.goto(url)
  await expect(groupButton(guest.page)).toContainText('Hacer en grupo')
  await groupButton(guest.page).click()
  await expect(panel(guest.page)).toContainText('Los grupos son de Premium')

  // Lin borra el grupo: el enlace deja de servir.
  await owner.page.reload()
  await groupButton(owner.page).click()
  await panel(owner.page).getByRole('button', { name: 'Borrar el grupo' }).click()
  await panel(owner.page).locator('[data-gr-yes]').click()
  await expect(groupButton(owner.page)).toContainText('Hacer en grupo')
  await expect(stackOf(owner.page, 1)).toHaveCount(0)
  const gone = await guest.page.goto(invite)
  expect(gone?.status()).toBe(404)
  await expect(guest.page.locator('main').getByRole('searchbox')).toBeVisible()

  await owner.context.close()
  await guest.context.close()
})

test('sin sesión, la invitación pide cuenta; con el Premium de Lin terminado, no deja entrar', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const owner = await signedInBrowser(playwright, browser)
  await grantPremium(owner.email)
  const invite = await createGroup(owner.page)

  const visitor = await browser.newContext({ baseURL: new URL(owner.page.url()).origin })
  const page = await visitor.newPage()
  await page.goto(invite)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Lin te invita a hacer esta checklist en grupo',
  )
  const next = encodeURIComponent(invite)
  await expect(page.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute(
    'href',
    new RegExp(`next=${next.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`),
  )
  await expect(page.getByRole('link', { name: 'Entrar', exact: true }).last()).toHaveAttribute(
    'href',
    new RegExp(`next=${next.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`),
  )
  // Una página de invitación no se indexa.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await visitor.close()

  // Sin Premium, Lin sigue con su grupo, pero nadie nuevo entra, y la invitación no dice por qué.
  await lapsePremium(owner.email)
  await owner.page.reload()
  await groupButton(owner.page).click()
  await expect(panel(owner.page)).toContainText('Tu Premium terminó.')
  await expect(panel(owner.page).locator('[data-gr-url]')).toHaveCount(0)

  const guest = await signedInBrowser(playwright, browser, { character: KIWI })
  await guest.page.goto(invite)
  await expect(guest.page.getByRole('heading', { level: 1 })).toHaveText('Ahora no se puede entrar')
  await expect(guest.page.getByRole('button', { name: 'Unirme al grupo' })).toHaveCount(0)
  await expect(guest.page.locator('main').getByText(/Premium/)).toHaveCount(0)

  await owner.context.close()
  await guest.context.close()
})

test('un visitante no ve nada del grupo; una cuenta gratis ve el candado', async ({
  page,
  playwright,
  browser,
}) => {
  await page.goto(url)
  await expect(page.locator('.ck-row').first()).toBeVisible()
  await expect(groupButton(page)).toHaveCount(0)

  const free = await signedInBrowser(playwright, browser)
  await free.page.goto(url)
  await expect(groupButton(free.page)).toContainText('Hacer en grupo')
  await groupButton(free.page).click()
  await expect(panel(free.page)).toContainText('Los grupos son de Premium')
  await expect(panel(free.page).getByRole('link', { name: 'Ver Premium' })).toHaveAttribute(
    'href',
    '/premium',
  )
  await free.context.close()
})
