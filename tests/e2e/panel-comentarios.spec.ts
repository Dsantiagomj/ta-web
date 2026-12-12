import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { panelStrings } from '../../src/lib/admin/strings.ts'
import { WCAG, logInPanel, releaseLocks } from './panel-helpers.ts'
import { E2E_EDITOR_USER, E2E_PANEL_USER_2 } from './seed/guides.ts'

// «Comentarios» (CMT-4, S20.2): la cola de moderación en /admin/comentarios. Un administrador
// la ve, con sus pestañas y sin errores de accesibilidad; un editor sin «Moderar comentarios»
// no la ve en el menú y, si entra a mano, solo ve que no es para él.
const t = panelStrings.comments

test.describe('un administrador', () => {
  let userId: number

  test.beforeEach(async ({ page }) => {
    userId = await logInPanel(page, E2E_PANEL_USER_2)
  })

  test.afterEach(async ({ page }) => {
    await releaseLocks(page, userId)
  })

  test('ve «Comentarios» en el menú y la cola con sus pestañas', async ({ page }) => {
    await page.goto('/admin/comentarios')
    const menu = page.getByRole('navigation', { name: 'Menú del panel' })
    await expect(menu.getByRole('link', { name: /^Comentarios/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(page.getByRole('heading', { level: 1, name: t.title })).toBeVisible()

    const tabs = page.getByRole('navigation', { name: t.tabsLabel })
    await expect(tabs.getByRole('link', { name: t.tabs.reported })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await tabs.getByRole('link', { name: t.tabs.all }).click()
    await expect(page).toHaveURL(/\/admin\/comentarios\?tab=all$/)
    await expect(tabs.getByRole('link', { name: t.tabs.all })).toHaveAttribute(
      'aria-current',
      'page',
    )
    // Con o sin comentarios, la lista está o dice que no hay nada.
    await expect(page.getByRole('list', { name: t.listLabel })).toBeAttached()
  })

  test('no tiene errores de accesibilidad', async ({ page }) => {
    await page.goto('/admin/comentarios')
    await expect(page.getByRole('heading', { level: 1, name: t.title })).toBeVisible()
    const { violations } = await new AxeBuilder({ page })
      .include('.ta-comments')
      .withTags(WCAG)
      .analyze()
    expect(violations).toEqual([])
  })
})

test.describe('un editor sin el permiso', () => {
  let userId: number

  test.beforeEach(async ({ page }) => {
    userId = await logInPanel(page, E2E_EDITOR_USER)
  })

  test.afterEach(async ({ page }) => {
    await releaseLocks(page, userId)
  })

  test('no ve «Comentarios» en el menú y la vista le dice que no es para él', async ({ page }) => {
    await page.goto('/admin')
    const menu = page.getByRole('navigation', { name: 'Menú del panel' })
    await expect(menu.getByRole('link', { name: 'Pendiente' })).toBeVisible()
    await expect(menu.getByRole('link', { name: /^Comentarios/ })).toHaveCount(0)

    await page.goto('/admin/comentarios')
    await expect(page.getByText(t.noAccess)).toBeVisible()
    await expect(page.getByRole('button', { name: t.actions.hide })).toHaveCount(0)
  })
})
