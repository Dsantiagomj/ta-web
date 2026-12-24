import { expect, test } from '@playwright/test'

import { markInBothTabs, savedSteps, stepBox } from './fixtures/two-tabs'
import { seedChecklists } from './seed/checklists'

// Dos pestañas con la misma checklist que marcan casi a la vez, sin sesión: la segunda guarda sin
// haber visto la marca de la primera (src/lib/checklists/progress/clash.ts). Con sesión, en
// cuentas-progreso.spec.ts.
const url = `/${seedChecklists.nebuloso.slug}`

test('dos pestañas que marcan casi a la vez guardan las dos marcas', async ({ context }) => {
  const [first, second] = [await context.newPage(), await context.newPage()]
  for (const page of [first, second]) {
    await page.goto(url)
    await expect(stepBox(page, 1)).toBeEnabled()
  }
  // Sin separación chocan siempre; con unos milisegundos, casi siempre.
  for (const gap of [0, 5, 10]) {
    await test.step(`${gap} ms entre una y otra`, async () => {
      await markInBothTabs(first, second, gap)
      for (const page of [first, second]) {
        await expect.poll(() => savedSteps(page)).toBe(2)
        for (const n of [1, 2]) await expect(stepBox(page, n)).toBeChecked()
      }
      // Desmarcar en una después no lo devuelve la otra, que acaba de guardar la suya.
      for (const n of [1, 2]) {
        await stepBox(second, n).uncheck()
        await expect(stepBox(first, n)).not.toBeChecked()
      }
      await expect.poll(() => savedSteps(first)).toBe(0)
    })
  }
})
