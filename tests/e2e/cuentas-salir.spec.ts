import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { seedChecklists } from './seed/checklists'

// Marcar e irse a otra web en la misma pestaña antes de que salga el envío (1,5 s): la marca llega a
// la cuenta sin tener que volver. Al cerrarse, la página no llega a ver la respuesta del candado
// entre pestañas (src/lib/progress-sync/sync.ts, `onPageHide`).
const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const step = (page: Page, n: number) => page.getByRole('checkbox', { name: `Paso ${n} hecho` })

test('marcar e irse enseguida a otra web: la marca llega a la cuenta', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  const client = await newClient(playwright, { cookie })
  const steps = async () => {
    const body = (await (await client.get('/api/progress')).json()) as {
      entries: { kind: string; removed?: boolean }[]
    }
    return body.entries.filter((entry) => entry.kind === 'step' && !entry.removed).length
  }
  await context.route('http://otra-web.invalid/', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'Otra web' }),
  )
  await page.goto(CHECKLIST)
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('ta-web:progress-sync') ?? '{}').profile,
  )
  await page.waitForLoadState('networkidle')
  expect(await steps()).toBe(0)

  await step(page, 1).check()
  await page.goto('http://otra-web.invalid/')
  await expect.poll(steps, { timeout: 10_000 }).toBe(1)

  // Al volver sigue marcada, y volver a enviarla no la duplica ni la desmarca.
  await page.goto(CHECKLIST)
  await expect(step(page, 1)).toBeChecked()
  await page.waitForLoadState('networkidle')
  expect(await steps()).toBe(1)
  await client.dispose()
  await context.close()
})
