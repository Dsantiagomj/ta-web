import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { premiumWithTeam, TEAM_MATE } from './fixtures/cuentas-equipo'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { still } from './fixtures/still'
import { expectImageLoaded } from './images'
import { seedChecklists } from './seed/checklists'

// El mapa del equipo de /checklists (DESIGN.md, Checklists index): el ejemplo para todos y, con
// Premium y dos personajes o más, por dónde va cada uno (GET /api/equipo/checklists).

const SLUG = seedChecklists.nebuloso.slug
const team = (page: Page) => page.locator('[data-team]')
const rows = (page: Page) => page.locator('[data-list="equipo"] li')
const heads = (page: Page) => page.locator(`[data-team-of="${SLUG}"]`)

/** Marca los primeros `count` pasos de la checklist a esos personajes, por la API de la cuenta. */
async function markSteps(
  playwright: Parameters<typeof newClient>[0],
  cookie: string,
  marks: Record<string, number>,
) {
  const owner = await newClient(playwright, { cookie })
  const models = (await (await owner.get('/api/checklists/poster-progress')).json()) as {
    slug: string
    steps: [string][]
  }[]
  const steps = models.find(({ slug }) => slug === SLUG)!.steps
  const { profiles } = (await (await owner.get('/api/me')).json()) as {
    profiles: { id: string; name: string }[]
  }
  for (const [name, count] of Object.entries(marks)) {
    const entries = steps
      .slice(0, count)
      .map(([key], i) => ({ kind: 'step', key, value: { done: true }, at: Date.now() - 1000 + i }))
    const profile = profiles.find((one) => one.name === name)!.id
    const saved = await owner.post('/api/progress', { data: { profile, entries } })
    expect(saved.ok(), await saved.text()).toBe(true)
  }
  await owner.dispose()
}

test('sin cuenta enseña un ejemplo, con sus tres vistas y un solo enlace a Premium', async ({
  page,
}) => {
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await page.goto('/checklists')
  await expect(
    team(page).getByRole('heading', {
      name: 'La misma checklist, con todo tu equipo',
      exact: true,
    }),
  ).toBeVisible()
  await expect(rows(page)).toHaveCount(4)
  await team(page).scrollIntoViewIfNeeded()
  await expectImageLoaded(team(page).locator('[data-map="equipo"] img').first())
  const overlay = team(page).getByRole('button', { name: 'Encima del juego' })
  await overlay.click()
  await expect(overlay).toHaveAttribute('aria-expanded', 'true')
  await expect(team(page).locator('.tmap__v')).toHaveCSS('opacity', '1')
  await expect(rows(page).first()).toBeHidden()
  await expect(team(page).getByRole('link')).toHaveText(['Ver Premium'])
  expect(asked).not.toContain('/api/equipo/checklists')
})

test('con Premium y un solo personaje sigue el ejemplo, sin vender Premium', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto('/checklists')
  await expect(page.locator('html[data-premium]')).toHaveCount(1)
  await expect(team(page)).toContainText('en cuanto marques sus pasos')
  await expect(team(page).getByRole('link')).toHaveText(/^Abrir la checklist/)
  await expect(heads(page)).toBeHidden()
  await context.close()
})

test('con equipo dice por dónde va cada uno, en el mapa y en la ventana de su checklist', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, cookie } = await premiumWithTeam(playwright, browser)
  await markSteps(playwright, cookie, { Lin: 1 })
  await still(page)
  await page.goto('/checklists')
  await expect(
    team(page).getByRole('heading', { name: 'Por dónde va tu equipo', exact: true }),
  ).toBeVisible()
  await expect(rows(page)).toHaveCount(2)
  await expect(rows(page).first()).toContainText(/Lin Tú\s*Paso 2: /)
  await expect(rows(page).nth(1)).toContainText(/Kiwi\s*Sin empezar\s*0 %/)
  await expect(team(page).locator('[data-map="equipo"] .tmap__q')).toHaveCount(1)
  await expect(heads(page).locator('.sr-only')).toHaveText([/^Lin, /])
  const { violations } = await new AxeBuilder({ page }).include('[data-team]').analyze()
  expect(violations.map(({ id, nodes }) => ({ id, at: nodes.map((n) => n.target) }))).toEqual([])
  await context.close()
})

test('con muchos personajes salen ocho y cuántos quedan, también en el móvil', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const more = Array.from({ length: 9 }, (_, i) => ({
    ...TEAM_MATE,
    name: `Nara-${'abcdefghi'[i]}`,
  }))
  const { context, page, cookie } = await premiumWithTeam(playwright, browser, more)
  await markSteps(playwright, cookie, Object.fromEntries(more.map(({ name }) => [name, 1])))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/checklists')
  await expect(rows(page)).toHaveCount(8)
  await expect(
    team(page).getByRole('link', { name: 'Y 3 personajes más, en tu cuenta' }),
  ).toBeVisible()
  await expect(team(page).locator('[data-map="equipo"][data-many] .tmap__q')).toHaveCount(7)
  await expect(heads(page).locator('img')).toHaveCount(4)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wide).toBeLessThanOrEqual(0)
  await context.close()
})
