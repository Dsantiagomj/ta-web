import { expect, test } from '@playwright/test'
import { Client } from 'pg'

import { E2E_DATABASE_URL } from '../../src/lib/db/dev-database.ts'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// PREM-8 (DESIGN.md, Header account button, «Seguir donde ibas»): el menú de la cuenta de un
// miembro Premium muestra lo último que tocó su personaje, con «Paso N de M», y lo abre en ese
// paso. Una cuenta gratis no ve nada.

/** Premium por una concesión manual, escrita en la base de las pruebas. */
async function grantPremium(email: string): Promise<void> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(
      `insert into member_entitlement (member_id, source, plan, status)
       select id, 'manual', 'premium', 'active' from member where email = $1`,
      [email],
    )
  } finally {
    await client.end()
  }
}

const checklistPath = `/${seedChecklists.nebuloso.slug}`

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
  await box.check()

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
  await steps.nth(1).evaluate((step) => {
    window.scrollTo(0, step.getBoundingClientRect().top + window.scrollY - 10)
  })
  // Se apunta un rato después de dejar de moverse (el desplazamiento es suave).
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.stringify(JSON.parse(localStorage.getItem('ta-web:resume') ?? '{}')),
      ),
    )
    .toContain('"kind":"guide"')
  await avatar.click()
  await expect(card).toContainText(seedGuide.title)
  await expect(card).toContainText(new RegExp(`Paso \\d+ de ${count}`))
  await expect(card).toHaveAttribute('href', new RegExp(`^/${seedGuide.slug}#paso-\\d+$`))
  await context.close()
})

test('gratis: el menú no lleva «Seguir donde ibas»', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(`${checklistPath}#paso-2`)
  const box = page.getByRole('checkbox', { name: 'Paso 2 hecho' })
  await expect(box).toBeEnabled()
  await box.check()
  await page.getByRole('button', { name: /^Tu cuenta:/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Seguir donde ibas:/ })).toHaveCount(0)
  await context.close()
})
