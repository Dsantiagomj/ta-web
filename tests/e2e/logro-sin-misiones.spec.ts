import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { MODES } from '../../src/lib/theme/theme.ts'
import { seedAchievement } from './seed/achievements.ts'

// Un logro que DofusDB da sin misiones, como los de Alineamiento (backlog S-06): en lugar de
// «Las misiones», la página enseña lo que pide el juego, y nunca «0 misiones».

const { alignment } = seedAchievement
const url = `/${alignment.page.slug}`

test.describe('página de un logro sin misiones', () => {
  test('la cabecera cuenta los objetivos y la lista dice lo que pide el logro', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(alignment.page.name)
    await expect(page.locator('.lo__meta')).toHaveText(alignment.page.meta)
    await expect(page.getByText(/0 misiones/)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Las misiones' })).toHaveCount(0)

    const objectives = page.getByRole('region', { name: 'Lo que pide el logro' })
    await expect(objectives).toBeVisible()
    await expect(objectives.getByText(alignment.page.description)).toBeVisible()
    await expect(objectives.getByRole('listitem')).toHaveText(alignment.page.objectives)
    await expect(objectives.getByRole('link')).toHaveCount(0)

    // Al lado, lo que escribió Torre y las recompensas.
    const side = (await page.getByRole('region', { name: 'Torre te avisa' }).boundingBox())!
    const list = (await objectives.boundingBox())!
    await expect(page.getByText(alignment.page.intro)).toBeVisible()
    expect(side.x).toBeGreaterThanOrEqual(list.x + list.width)
    await expect(page.getByRole('heading', { name: 'Recompensas' })).toBeVisible()
    // Sin misiones no hay nada que empezar.
    await expect(page.getByRole('link', { name: 'Empezar' })).toHaveCount(0)
  })

  test('al final, los logros de su metalogro', async ({ page }) => {
    await page.goto(url)
    const chain = page.getByRole('navigation', { name: `Los logros de ${alignment.group.name}` })
    await expect(chain.getByRole('link', { name: alignment.previous.name })).toHaveAttribute(
      'href',
      `/${alignment.previous.slug}`,
    )
    await expect(chain.locator('[aria-current]')).toContainText(alignment.page.name)
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en modo ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.goto(url)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
})
