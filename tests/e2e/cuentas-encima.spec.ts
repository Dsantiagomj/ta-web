import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { expectFocusInSettings } from './fixtures/encima'
import { seedChecklists } from './seed/checklists'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide } from './seed/guides'

// «Encima del juego» en una checklist, misión a misión (checklist-encima, DESIGN.md, Game
// overlay), sobre el Nebuloso de scripts/seed-e2e.ts: el paso 1 con la misión de la guía de
// prueba, el 2 con «Sangre fría» a medias y el 3 sin misiones.

const neb = seedChecklists.nebuloso
const dofus = seedDofus.ocre
const OPEN = 'Abrir la checklist en una ventana pequeña encima del juego, una misión a la vez'
// Un paso de la guía de prueba: la ventana trae la guía de Torrente Arcano de la misión.
const GUIDE_STEP = 'Una vez terminado el combate, vuelve a hablar con cualquiera de las anutrof'

test('con Premium: la checklist en una ventana, misión a misión, con la guía de cada misión', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${neb.slug}`)
  const giver = page.locator('article#paso-1 .ck-q', {
    has: page.locator('.ck-q__t', { hasText: seedGuide.title }),
  })
  // La isla ya pintó la página: el ✓ de la misión ya se puede pulsar.
  await expect(giver.locator('[data-q-hit]')).toBeEnabled()

  // Chromium tiene Document Picture-in-Picture: la ventana llega como otra página.
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OPEN }).click(),
  ])
  await expect(overlay.locator('.ov__where')).toHaveText('Paso 1 de 3')
  await expect(overlay.locator('.ovm__t')).toHaveText(seedGuide.title)
  await expect(overlay.locator('.ovg')).toContainText(GUIDE_STEP)
  await expect(page.locator('.ck-row[data-n="1"]')).toHaveAttribute(
    'data-overlay-here',
    'En la ventana',
  )
  await expect(giver).toHaveAttribute('data-overlay-here', 'En la ventana')

  // Necesitarás del paso, con sus casillas (las de la página): lo que guarda el paso y lo que
  // pide la guía de su misión. Y el de la guía de la misión.
  const needs = overlay.locator('.ovm__stepneeds')
  await expect(needs.locator('summary')).toHaveText('Necesitarás en este paso0 de 5')
  await needs.locator('summary').click()
  const item = needs.getByRole('checkbox').first()
  await item.check()
  await expect(needs.locator('summary')).toContainText('1 de 5')
  await expect(page.locator('article#paso-1 [data-own]').first()).toBeChecked()
  await expect(overlay.locator('.ovm__needs')).toContainText(seedGuide.needsItems[0]!.name)

  // Con los ajustes abiertos, el teclado no llega a lo que tapan.
  await overlay.getByRole('button', { name: 'Ajustes de la ventana' }).click()
  await expectFocusInSettings(overlay)
  await overlay.keyboard.press('Escape')
  await expect(overlay.getByRole('button', { name: 'Ajustes de la ventana' })).toBeFocused()

  // «Hecha» la marca en la página; era la única del paso, que se completa, y sigue el 2.
  await overlay.getByRole('button', { name: 'Hecha', exact: true }).click()
  await expect(giver).toHaveAttribute('data-state', 'done')
  await expect(overlay.locator('.ov__where')).toHaveText('Paso 2 de 3')
  await expect(overlay.locator('.ovm__t')).toHaveText(neb.stopQuest.name)
  await expect(overlay.locator('.ovm__stop')).toContainText(neb.steps.stop)
  await expect(page.getByRole('checkbox', { name: 'Paso 1 hecho' })).toBeChecked()

  // De vuelta en el paso 1, ya hecho: sus objetos están gastados y no se cambian.
  await overlay.getByRole('button', { name: 'Misión anterior' }).click()
  await expect(overlay.locator('.ov__where')).toHaveText('Paso 1 de 3')
  await expect(needs.locator('summary')).toContainText('5 de 5')
  await needs.locator('summary').click()
  for (const box of await needs.getByRole('checkbox').all()) await expect(box).toBeDisabled()
  await overlay.getByRole('button', { name: 'Misión siguiente' }).click()
  await expect(overlay.locator('.ov__where')).toHaveText('Paso 2 de 3')

  // La que se deja a medias pasa sin marcarla: completar el paso la deja en su parada.
  await overlay.getByRole('button', { name: 'Llegué hasta aquí' }).click()
  await expect(overlay.locator('.toast[data-visible]')).toHaveText('Paso 2 hecho. Ahora el 3.')
  await expect(overlay.locator('.ov__where')).toHaveText('Paso 3 de 3')
  await expect(page.getByRole('checkbox', { name: 'Paso 2 hecho' })).toBeChecked()
  await expect(overlay.getByRole('button', { name: 'Completar paso 3' })).toBeEnabled()

  // Cerrarla quita las marcas de la página.
  await overlay.close()
  await expect(page.locator('[data-overlay-here]')).toHaveCount(0)
  await context.close()
})

test('con Premium: el camino de un Dofus en una ventana, misión a misión', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${dofus.slug}`)
  const [first, third] = [page.locator('#m1'), page.locator('#m3')]
  await expect(first.locator('.dquest__ck')).toBeEnabled()

  const open = page.locator('.darr__enc').getByRole('button')
  await expect(open).toHaveAccessibleName(
    'Abrir el camino en una ventana pequeña encima del juego, una misión a la vez',
  )
  const [overlay] = await Promise.all([context.waitForEvent('page'), open.click()])
  await expect(overlay.locator('.ov__where')).toHaveText('Misión 1 de 5')
  await expect(overlay.locator('.ovm__t')).toHaveText(dofus.torreQuests.own)
  await expect(first.locator('.dquest__t')).toHaveAttribute('data-overlay-here', 'En la ventana')
  await expect(open).toContainText('Abierta en la misión 1 de 5')

  // «Hecha» la marca en la página y sigue la siguiente sin hacer: la segunda fila lleva también
  // esa misión, y ya está.
  await overlay.getByRole('button', { name: 'Hecha', exact: true }).click()
  await expect(first.locator('.dquest__ck')).toHaveAttribute('aria-pressed', 'true')
  await expect(overlay.locator('.ov__where')).toHaveText('Misión 3 de 5')
  await expect(overlay.locator('.ovm__t')).toHaveText(dofus.torreQuests.noGuide)
  await expect(third.locator('.dquest__t')).toHaveAttribute('data-overlay-here', 'En la ventana')

  // Cerrarla quita la marca de la página.
  await overlay.close()
  await expect(page.locator('[data-overlay-here]')).toHaveCount(0)
  await context.close()
})

test('«Minimizar» encoge la ventana hasta su cabecera, y «Agrandar» la devuelve', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, { viewport: null })
  await grantPremium(email)
  await page.goto(`/${neb.slug}`)
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OPEN }).click(),
  ])
  await expect(overlay.locator('.ovg')).toContainText(GUIDE_STEP)

  // Minimizada solo se ve la cabecera, sin moverse de sitio; al agrandarla vuelve como estaba.
  const box = () => overlay.evaluate(() => ({ x: screenX, y: screenY, tall: innerHeight }))
  const before = await box()
  await overlay.getByRole('button', { name: 'Minimizar la ventana' }).click()
  await expect(overlay.getByRole('button', { name: 'Hecha', exact: true })).toBeHidden()
  await expect(overlay.locator('.ov__where')).toBeInViewport({ ratio: 1 })
  const small = await box()
  // Chrome no la deja bajar de 100px con su marco; sin marco, como aquí, ese es el alto de dentro.
  expect(small.tall).toBeLessThanOrEqual(100)
  expect([small.x, small.y]).toEqual([before.x, before.y])
  await overlay.getByRole('button', { name: 'Agrandar la ventana' }).click()
  await expect(overlay.getByRole('button', { name: 'Hecha', exact: true })).toBeInViewport()
  expect(Math.abs((await box()).tall - before.tall)).toBeLessThanOrEqual(2)
  await context.close()
})

test('con cuenta gratis, la checklist no trae «Encima del juego»', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(`/${neb.slug}`)
  await expect(page.locator('[data-q-hit]').first()).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Tu cuenta', exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: OPEN })).toHaveCount(0)
  await context.close()
})
