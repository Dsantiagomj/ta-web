import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedChecklists } from './seed/checklists'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide } from './seed/guides'

// Misiones hechas en toda la web (QUEST-1..3, S16): con Premium, «Marcar como hecha» en la guía
// de una misión es la misma marca que la de las checklists, y al revés; el logro, la guía de
// Dofus y el índice de Dofus la cuentan. Sin Premium, el mismo marcado enseña el candado. La
// semilla: «Seis pies bajo tierra» (DofusDB 1976) es el paso 1 del Nebuloso, una misión del
// logro «La ocasión hace al ladrón» y una fila del Dofus Ocre.

const GUIDE = `/${seedGuide.slug}`
const ACHIEVEMENT = `/${seedGuide.achievement.slug}`
const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const QUEST_ID = '1976'
const LOCK_GUIDE = 'Márcala aquí y sale hecha en tus checklists, logros y guías de Dofus.'
const LOCK_LIST = 'Con Premium, aquí ves cuáles ya hicieron tú y tus otros personajes.'

const markButton = (page: Page) =>
  page.getByRole('button', { name: `Marcar «${seedGuide.title}» como hecha` })
const unmarkButton = (page: Page) =>
  page.getByRole('button', { name: `Desmarcar «${seedGuide.title}»` })
const checklistQuest = (page: Page) =>
  page
    .locator('#paso-1 .ck-q', { has: page.locator('.ck-q__t', { hasText: seedGuide.title }) })
    .locator('[data-q-hit]')
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ta-web:progress') ?? 'null'))

test('con Premium, marcar en la guía sale hecha en la checklist, el logro y los Dofus, y al revés', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)

  await page.goto(GUIDE)
  await expect(page.getByText(LOCK_GUIDE)).toBeHidden()
  await markButton(page).click()
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(unmarkButton(page)).toHaveText('Hecha')
  await expect(
    page.getByText('También sale hecha en tus checklists, logros y guías de Dofus.'),
  ).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: '«Seis pies' })).toContainText('hecha')
  // La misma entrada que escriben las checklists, sin paso: hecha en todas.
  expect((await stored(page)).quests[QUEST_ID]).toMatchObject({ o: 'done' })

  // La checklist la tiene hecha, y su paso también.
  await page.goto(CHECKLIST)
  await expect(checklistQuest(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('checkbox', { name: 'Paso 1 hecho' })).toBeChecked()

  // El logro: su fila marcada y la cuenta sobre la lista.
  await page.goto(ACHIEVEMENT)
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.lq-sum').first()).toContainText(/^1 de \d+ misiones hechas/)
  await expect(page.getByText(LOCK_LIST)).toBeHidden()

  // La guía del Dofus Ocre y su tarjeta en el índice.
  await page.goto(`/${seedDofus.ocre.slug}`)
  await expect(page.locator('li.lq__item[data-done]').first()).toBeVisible()
  await page.goto('/guias-dofus')
  const card = page.locator('.dcard-cell[data-q]', { hasText: seedDofus.ocre.name })
  await expect(card.locator('.dcard__done')).toHaveAttribute(
    'aria-label',
    /% de sus misiones hechas|Todas/,
  )
  await expect(card.locator('.dcard__done-p')).not.toHaveText('0 %')

  // Al revés: desmarcada en la checklist, la guía vuelve a «Marcar como hecha».
  await page.goto(CHECKLIST)
  await checklistQuest(page).click()
  await expect(checklistQuest(page)).toHaveAttribute('aria-pressed', 'false')
  await page.goto(GUIDE)
  await expect(markButton(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(markButton(page)).toBeEnabled()

  // Y marcada en la checklist, la guía la da por hecha; «Deshacer» en la guía la desmarca.
  await page.goto(CHECKLIST)
  await checklistQuest(page).click()
  await page.goto(GUIDE)
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await unmarkButton(page).click()
  await expect(markButton(page)).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

test('con cuenta gratis, el candado: en la guía al pulsar, y una vez sobre las misiones del logro', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(GUIDE)
  await expect(page.locator('.qd__btn--on')).toBeHidden()
  await expect(page.getByText(LOCK_GUIDE)).toBeHidden()
  await page.locator('.qd-lock summary').click()
  await expect(page.getByText(LOCK_GUIDE)).toBeVisible()
  await expect(page.locator('.qd-lock').getByRole('link', { name: 'Ver Premium' })).toHaveAttribute(
    'href',
    '/premium',
  )

  await page.goto(ACHIEVEMENT)
  await expect(page.getByText(LOCK_LIST)).toBeVisible()
  await expect(page.locator('.lq-done')).toHaveCount(0)
  await context.close()
})

test('sin sesión, el mismo candado y nada de la isla de Premium', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })
  await page.goto(GUIDE)
  await expect(page.locator('.qd-lock summary')).toBeVisible()
  await expect(page.locator('.qd__btn--on')).toBeHidden()
  await page.goto(ACHIEVEMENT)
  await expect(page.getByText(LOCK_LIST)).toBeVisible()
  await page.waitForLoadState('networkidle')
  const bodies = await Promise.all(
    scripts.map((url) =>
      page.request
        .get(url)
        .then((r) => r.text())
        .catch(() => ''),
    ),
  )
  expect(bodies.some((body) => body.includes('qd-toast__act'))).toBe(false)
})
