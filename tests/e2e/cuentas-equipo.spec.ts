import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { premiumWithTeam } from './fixtures/cuentas-equipo'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedGuide } from './seed/guides'

// Mi equipo (PREM-9, DESIGN.md, Team): con Premium y dos personajes, el logro y la guía de la
// misión dicen qué hizo el otro personaje y dejan marcarlo por él. La semilla: «Seis pies bajo
// tierra» (DofusDB 1976), una misión del logro «La ocasión hace al ladrón».

const GUIDE = `/${seedGuide.slug}`
const ACHIEVEMENT = `/${seedGuide.achievement.slug}`
const QUEST_ID = '1976'
const TITLE = seedGuide.title
const LOCK_LIST = 'Con Premium, aquí ves cuáles ya hicieron tú y tus otros personajes.'

const row = (page: Page) => page.locator(`li.lq__item[data-q~="${QUEST_ID}"]`)
const stack = (page: Page) => row(page).locator('.tm-stack')
const dialog = (page: Page) =>
  page.getByRole('dialog', { name: `Tus otros personajes en «${TITLE}»` })
const chips = (page: Page) => page.locator('.tm-chip')

test('con Premium se marca la misión para el otro personaje y sigue marcada al recargar', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser)

  await page.goto(ACHIEVEMENT)
  // El resumen: el activo primero, con «(tú)», y el otro personaje, sin nada hecho todavía.
  await expect(chips(page)).toHaveCount(2)
  await expect(chips(page).first()).toContainText('Lin (tú)')
  await expect(chips(page).nth(1)).toContainText('Kiwi')
  await expect(chips(page).nth(1).locator('b')).toHaveText(/^0\//)
  await expect(stack(page)).toContainText('0 de 1')

  // El menú de la fila, junto a las caras; el foco entra en él.
  await stack(page).click()
  await expect(stack(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(dialog(page)).toBeVisible()
  const kiwi = dialog(page).getByRole('button', { name: 'Kiwi: sin hacer. Marcar como hecha' })
  await expect(kiwi).toBeFocused()
  await kiwi.click()
  await expect(
    dialog(page).getByRole('button', { name: 'Kiwi: hecha. Desmarcar' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(stack(page)).toContainText('Todos la hicieron')
  await expect(page.locator('.toast[data-visible]')).toContainText(`«${TITLE}» hecha para Kiwi`)
  await expect(chips(page).nth(1).locator('b')).toHaveText(/^1\//)

  // Escape cierra y el foco vuelve a las caras.
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(stack(page)).toBeFocused()

  // Está guardada en la cuenta: recargando, Kiwi la sigue teniendo hecha.
  await page.reload()
  await expect(stack(page)).toContainText('Todos la hicieron')
  await expect(chips(page).nth(1).locator('b')).toHaveText(/^1\//)

  // El filtro deja las misiones que hicieron todos: Lin no hizo ninguna.
  await page.getByRole('button', { name: 'Todos la hicieron', exact: true }).first().click()
  await expect(page.locator('.tm-empty')).toBeVisible()
  await page.getByRole('button', { name: 'Todas', exact: true }).first().click()
  await expect(row(page)).toBeVisible()

  // Al cambiar a Kiwi, su propio control la da por hecha (la misma entrada que escribió el menú).
  await page.evaluate(() => {
    const { list } = JSON.parse(localStorage.getItem('ta-web:character')!) as {
      list: { id: string; name: string }[]
    }
    const id = list.find((c) => c.name === 'Kiwi')!.id
    window.dispatchEvent(new CustomEvent('ta:personaje', { detail: { id }, cancelable: true }))
  })
  await expect(page.locator('.toast[data-visible]')).toHaveText('Ahora ves el progreso de Kiwi.')
  await expect(row(page).locator('.lq-done')).toHaveAttribute('aria-pressed', 'true')
  await expect(chips(page).first()).toContainText('Kiwi (tú)')
  await expect(chips(page).first().locator('b')).toHaveText(/^1\//)
  // Ahora el «otro» es Lin, que no la hizo.
  await expect(stack(page)).toContainText('0 de 1')
  await context.close()
})

test('en la guía de la misión, la fila bajo «Hecha» marca para el otro personaje', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser)
  await page.goto(GUIDE)
  const group = page.getByRole('group', { name: 'Tus otros personajes' })
  const kiwi = group.getByRole('button', { name: 'Kiwi: sin hacer. Marcar como hecha' })
  await expect(kiwi).toBeVisible()
  await kiwi.click()
  await expect(group.getByRole('button', { name: 'Kiwi: hecha. Desmarcar' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.toast[data-visible]')).toContainText(`«${TITLE}» hecha para Kiwi`)
  // Su propio control, el del personaje activo, no se movió.
  await expect(page.getByRole('button', { name: `Marcar «${TITLE}» como hecha` })).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  // «Deshacer» lo desmarca en la cuenta, y recargar lo confirma.
  const undone = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/progress') && response.request().method() === 'POST',
  )
  await page.locator('.toast[data-visible]').getByRole('button', { name: 'Deshacer' }).click()
  await expect(
    group.getByRole('button', { name: 'Kiwi: sin hacer. Marcar como hecha' }),
  ).toBeVisible()
  // La fila cambia antes de que conteste el servidor: se recarga cuando ya lo guardó.
  expect((await undone).ok()).toBe(true)
  await page.reload()
  await expect(
    group.getByRole('button', { name: 'Kiwi: sin hacer. Marcar como hecha' }),
  ).toBeVisible()
  await context.close()
})

test('el menú abierto pasa axe (WCAG 2.2 AA)', async ({ playwright, browser }) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser)
  await page.goto(ACHIEVEMENT)
  await stack(page).click()
  await expect(dialog(page)).toBeVisible()
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )
  const axe = await new AxeBuilder({ page })
    .include('.tm-pop')
    .include('.tm-sum')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(axe.violations).toEqual([])
  await context.close()
})

test('con cuenta gratis no hay caras ni resumen, y el candado habla del equipo', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(ACHIEVEMENT)
  await expect(page.getByText(LOCK_LIST)).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.tm-stack, .tm-chip, .tm-sum')).toHaveCount(0)
  await context.close()
})

test('con un solo personaje, Premium no ve nada nuevo', async ({ playwright, browser }) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(ACHIEVEMENT)
  await expect(row(page).locator('.lq-done')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.tm-stack, .tm-chip, .tm-sum')).toHaveCount(0)
  await context.close()
})
