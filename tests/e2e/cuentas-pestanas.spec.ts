import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { markInBothTabs, savedSteps, stepBox } from './fixtures/two-tabs'
import { seedChecklists } from './seed/checklists'

// El choque de checklist-dos-pestanas.spec.ts con la sesión abierta: además de verse en las dos
// pestañas, las dos marcas llegan a la cuenta.
const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const stored = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? 'null'), key)

test('dos pestañas que marcan casi a la vez: las dos marcas llegan a la cuenta', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  const client = await newClient(playwright, { cookie })
  const second = await context.newPage()
  for (const tab of [page, second]) {
    await tab.goto(CHECKLIST)
    await expect.poll(async () => (await stored(tab, 'ta-web:progress-sync'))?.profile).toBeTruthy()
    await tab.waitForLoadState('networkidle')
  }
  await markInBothTabs(page, second, 5)
  for (const tab of [page, second]) {
    await expect.poll(() => savedSteps(tab)).toBe(2)
    for (const n of [1, 2]) await expect(stepBox(tab, n)).toBeChecked()
  }
  const saved = Object.keys((await stored(page, 'ta-web:progress')).steps)
  const inAccount = async () => {
    const { entries } = (await (await client.get('/api/progress')).json()) as {
      entries: { kind: string; key: string }[]
    }
    return entries.filter((entry) => entry.kind === 'step').map((entry) => entry.key)
  }
  await expect.poll(inAccount, { timeout: 15_000 }).toEqual(expect.arrayContaining(saved))
  await client.dispose()
  await context.close()
})
