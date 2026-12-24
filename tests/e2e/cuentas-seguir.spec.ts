import { expect, test, type Page } from '@playwright/test'
import { Client } from 'pg'

import { E2E_DATABASE_URL } from '../../src/lib/db/dev-database.ts'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// PREM-8 (DESIGN.md, Header account button, «Seguir donde ibas»): el menú de la cuenta de un
// miembro Premium muestra lo último que tocó su personaje, con «Paso N de M», y lo abre en ese
// paso. Una cuenta gratis no ve nada.

async function runSql(sql: string, email: string): Promise<void> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(sql, [email])
  } finally {
    await client.end()
  }
}

/** Premium por una concesión manual, escrita en la base de las pruebas. */
const grantPremium = (email: string) =>
  runSql(
    `insert into member_entitlement (member_id, source, plan, status)
     select id, 'manual', 'premium', 'active' from member where email = $1`,
    email,
  )
const endPremium = (email: string) =>
  runSql(
    `delete from member_entitlement where member_id = (select id from member where email = $1)`,
    email,
  )

const checklistPath = `/${seedChecklists.nebuloso.slug}`

/**
 * Espera a que la página sepa de qué cuenta es el progreso: lo que se marca antes es del navegador,
 * y al entrar en otra página se ofrece importarlo con un diálogo que tapa el menú.
 */
const accountReady = (page: Page) =>
  page.waitForFunction(
    () => JSON.parse(localStorage.getItem('ta-web:progress-sync') ?? '{}').profile,
  )

test('Premium: la checklist que tocó, en su paso; luego la guía que leía', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)

  await page.goto(`${checklistPath}#paso-2`)
  const box = page.getByRole('checkbox', { name: 'Paso 2 hecho' })
  await expect(box).toBeEnabled()
  const total = await page.locator('.ck-row[data-n]').count()
  await accountReady(page)
  // La isla que lo apunta baja aparte, después de la cuenta: se marca hasta que quede apuntado.
  await expect(async () => {
    await box.uncheck()
    await box.check()
    const resume = await page.evaluate(() => localStorage.getItem('ta-web:resume'))
    expect(resume).toContain('"kind":"checklist"')
  }).toPass()

  await page.goto('/')
  const avatar = page.getByRole('button', { name: /^Tu cuenta:/ })
  await avatar.click()
  const card = page.getByRole('link', { name: /^Seguir donde ibas:/ })
  await expect(card).toHaveAttribute('href', `${checklistPath}#paso-2`)
  await expect(card).toContainText(`Paso 2 de ${total}`)
  await expect(card).toContainText('Hace un momento')
  await card.click()
  await expect(page).toHaveURL(`${checklistPath}#paso-2`)
  await expect(page.locator('article.ck-step[data-step="2"]')).toBeVisible()

  // Una guía: el paso que quedó arriba en pantalla tras moverse por ella.
  await page.goto(`/${seedGuide.slug}`)
  const steps = page.locator('li.qstep')
  const count = await steps.count()
  expect(count).toBeGreaterThan(1)
  // Se apunta un rato después de dejar de moverse (el desplazamiento es suave), y solo si la isla ya
  // escuchaba: se repite el aviso de movimiento, porque volver al mismo sitio no lanza otro.
  await expect(async () => {
    await steps.nth(1).evaluate((step) => {
      window.scrollTo(0, step.getBoundingClientRect().top + window.scrollY - 10)
      window.dispatchEvent(new Event('scroll'))
    })
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('ta-web:resume')), { timeout: 2_500 })
      .toContain('"kind":"guide"')
  }).toPass()
  await avatar.click()
  await expect(card).toContainText(seedGuide.title)
  await expect(card).toContainText(new RegExp(`Paso \\d+ de ${count}`))
  await expect(card).toHaveAttribute('href', new RegExp(`^/${seedGuide.slug}#paso-\\d+$`))
  await context.close()
})

test('Premium: lo que se marca antes de que la cuenta responda también cuenta', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, {
    serviceWorkers: 'block',
  })
  await grantPremium(email)
  // La primera visita deja sabido en el navegador el personaje y que hay Premium.
  await page.goto('/')
  await page.waitForFunction(
    () =>
      localStorage.getItem('ta-web:character') !== null &&
      document.documentElement.hasAttribute('data-premium'),
  )

  // En la checklist la cuenta no llega a responder: se marca y se va a otra página.
  await page.route('**/api/me', () => {})
  await page.goto(`${checklistPath}#paso-2`)
  const box = page.getByRole('checkbox', { name: 'Paso 2 hecho' })
  await expect(box).toBeEnabled()
  await box.check()
  await page.unroute('**/api/me')
  await page.goto('/')
  await page.getByRole('button', { name: /^Tu cuenta:/ }).click()
  await expect(page.getByRole('link', { name: /^Seguir donde ibas:/ })).toHaveAttribute(
    'href',
    `${checklistPath}#paso-2`,
  )
  await context.close()
})

test('con el Premium vencido, lo apuntado se borra cuando la cuenta responde', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, {
    serviceWorkers: 'block',
  })
  await grantPremium(email)
  await page.goto('/')
  await page.waitForFunction(
    () =>
      localStorage.getItem('ta-web:character') !== null &&
      document.documentElement.hasAttribute('data-premium'),
  )
  await endPremium(email)

  // Se marca antes de que la cuenta responda: queda apuntado, porque el navegador aún cree que hay.
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/api/me', async (route) => {
    await held
    await route.continue()
  })
  const resume = () => page.evaluate(() => localStorage.getItem('ta-web:resume'))
  await page.goto(`${checklistPath}#paso-2`)
  const box = page.getByRole('checkbox', { name: 'Paso 2 hecho' })
  await expect(box).toBeEnabled()
  await box.check()
  expect(await resume()).toContain('"kind":"checklist"')
  answer()
  await expect.poll(resume).toBeNull()
  // Lo marcado es del progreso, y sigue.
  await expect(box).toBeChecked()
  await context.close()
})

test('gratis: el menú no lleva «Seguir donde ibas»', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(`${checklistPath}#paso-2`)
  const box = page.getByRole('checkbox', { name: 'Paso 2 hecho' })
  await expect(box).toBeEnabled()
  await accountReady(page)
  await box.check()
  await page.getByRole('button', { name: /^Tu cuenta:/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Seguir donde ibas:/ })).toHaveCount(0)
  await context.close()
})
