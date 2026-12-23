import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'
import { indexChecklists } from './seed/checklists-index.ts'
import { E2E_PANEL_USER_9 } from './seed/guides.ts'

// Las almas del Ocre que se capturan en los pasos de otra checklist (DESIGN.md, Dofus checklist:
// Souls to capture), sobre el rush de prueba: el alma de Mob Lasponja, de nivel 25, sale en los
// pasos 1 y 3. Su casilla es la misma de la checklist del Ocre, que se mira en la vista previa.

const rush = seedChecklists.rush
const ocre = indexChecklists.legacy
const [boss] = indexChecklists.souls.monsters

const section = (page: Page, n: number) =>
  page.locator(`article#paso-${n}`).getByRole('region', { name: 'Almas para el Dofus Ocre' })
const box = (page: Page, n: number) =>
  section(page, n).getByRole('checkbox', { name: `Alma de ${boss.name} capturada` })
const card = (page: Page) =>
  page.locator('[data-sl-panel]:visible .sl-soul:visible', { hasText: boss.name })

async function openStep(page: Page, n: number) {
  await page.goto('about:blank')
  await page.goto(`/${rush.slug}#paso-${n}`)
  await expect(box(page, n)).toBeEnabled()
}

async function openOcre(page: Page) {
  await page.goto(`/vista-previa?slug=${ocre.slug}`)
  await expect(page.locator('[data-sl-own]').first()).toBeEnabled()
}

test('el paso dice con qué piedra se captura, y no repite el jefe', async ({ page }) => {
  await openStep(page, 1)
  await expect(section(page, 1)).toContainText(boss.name)
  await expect(section(page, 1)).toContainText('Piedra de alma pequeña')
  await expect(section(page, 1)).toContainText(
    `también queda marcada en la checklist del ${ocre.name}.`,
  )
  // El paso 2 no captura nada.
  // De cero: ir a la misma página con otro # no la recarga.
  await page.goto('about:blank')
  await page.goto(`/${rush.slug}#paso-2`)
  await expect(page.locator('article#paso-2')).toBeVisible()
  await expect(section(page, 2)).toHaveCount(0)
})

test('marcar el alma en un paso la marca en el Ocre, y al revés', async ({ page }) => {
  const login = await page.request.post('/api/users/login', { data: E2E_PANEL_USER_9 })
  expect(login.ok()).toBe(true)

  await openStep(page, 1)
  await box(page, 1).check()
  // Capturar un alma no es hacer el paso: el porcentaje sigue en 0.
  await expect(page.locator('[data-ck-pct]').first()).toHaveText(/^0\s*%?$/)
  await expect(page.getByRole('checkbox', { name: 'Paso 1 hecho' })).not.toBeChecked()

  await openOcre(page)
  await expect(card(page).getByRole('checkbox')).toBeChecked()

  // El otro paso que pasa la misma mazmorra la tiene también.
  await openStep(page, 3)
  await expect(box(page, 3)).toBeChecked()

  await openOcre(page)
  await card(page).getByRole('checkbox').uncheck()
  await openStep(page, 3)
  await expect(box(page, 3)).not.toBeChecked()
})

for (const width of [390, 1440]) {
  test(`a ${width}px pasa axe (WCAG 2.2 AA)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await openStep(page, 1)
    await box(page, 1).check()
    await page.waitForFunction(() =>
      document
        .getAnimations()
        // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .every((a) => a.playState !== 'running'),
    )
    // Solo la sección: el resto de la página ya lo mira checklist-progreso.spec.ts.
    const { violations } = await new AxeBuilder({ page })
      .include('article#paso-1 .ck-souls')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(
      violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
    ).toEqual([])
  })
}
