import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedChecklists } from './seed/checklists'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide } from './seed/guides'

// Misiones hechas en toda la web (QUEST-1..3, S16): con Premium, «Marcar como hecha» en la guía
// de una misión es la misma marca que la de las checklists, y al revés; el logro, la guía de
// Dofus y el índice de Dofus la cuentan. Sin Premium, el mismo marcado enseña un solo mensaje. La
// semilla: «Seis pies bajo tierra» (DofusDB 1976) es el paso 1 del Nebuloso, una misión del
// logro «La ocasión hace al ladrón» y una fila del Dofus Ocre.

const GUIDE = `/${seedGuide.slug}`
const ACHIEVEMENT = `/${seedGuide.achievement.slug}`
const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const QUEST_ID = '1976'
const LOCK_GUIDE = 'Al terminar, la marcas como hecha y sale hecha en tus checklists'

const markButton = (page: Page) =>
  page.getByRole('button', { name: `Marcar «${seedGuide.title}» como hecha` })
const unmarkButton = (page: Page) =>
  page.getByRole('button', { name: `Desmarcar «${seedGuide.title}»` })
const checklistQuest = (page: Page) =>
  page
    .locator('article#paso-1 .ck-q', {
      has: page.locator('.ck-q__t', { hasText: seedGuide.title }),
    })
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
  // «Marcar como hecha» está arriba y al final, y los dos van a la par.
  const top = page.locator('header.qhead .qhead__mark')
  await expect(top).toHaveText('Marcar como hecha')
  await expect(page.locator('#fin').getByRole('button', { name: /Marcar/ })).toBeVisible()
  // Marcar no mueve lo que hay debajo.
  const facts = () =>
    page.locator('.qhead__facts').evaluate((el) => el.getBoundingClientRect().top + scrollY)
  await expect(top).toBeEnabled()
  const before = await facts()
  await top.click()
  await expect(top).toHaveText('Hecha')
  expect(await facts()).toBe(before)
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await top.click()
  await expect(markButton(page)).toHaveAttribute('aria-pressed', 'false')
  await markButton(page).click()
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(unmarkButton(page)).toContainText('Hecha')
  await expect(
    page.getByText('Sale hecha también en tus checklists, logros y guías de Dofus.'),
  ).toBeVisible()
  await expect(top).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status').filter({ hasText: '«Seis pies' })).toContainText('hecha')
  // La misma entrada que escriben las checklists, sin paso: hecha en todas.
  expect((await stored(page)).quests[QUEST_ID]).toMatchObject({ o: 'done' })

  // La checklist la tiene hecha, y su paso también.
  await page.goto(CHECKLIST)
  await expect(checklistQuest(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('checkbox', { name: 'Paso 1 hecho' })).toBeChecked()

  // El logro: su fila marcada, y la cabecera y el mapa llevan a la primera que falta.
  await page.goto(ACHIEVEMENT)
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.lo-quest[data-done]')).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Seguir con la misión 1' })).toHaveAttribute(
    'href',
    `/${seedGuide.prerequisite.slug}`,
  )
  await expect(page.locator('.lo-quest[data-next]')).toContainText(seedGuide.prerequisite.title)

  // La guía del Dofus Ocre y su tarjeta en el índice.
  await page.goto(`/${seedDofus.ocre.slug}`)
  await expect(page.locator('.dquest[data-done]').first()).toBeVisible()
  await expect(
    page.getByRole('button', { name: /^Juegas con Lin, \d+ de \d+ misiones/ }),
  ).toBeVisible()
  await page.goto('/guias-dofus')
  const card = page.locator('.dgal__cell[data-q]', { hasText: seedDofus.ocre.name })
  await expect(card.locator('.dgal__done')).toHaveAttribute(
    'aria-label',
    /% de sus misiones hechas|Todas/,
  )
  await expect(card.locator('.dgal__done-p')).not.toHaveText('0 %')

  // Al revés: desmarcada en la checklist, la guía vuelve a «Marcar como hecha». Con el paso 1 hecho,
  // la checklist se abre en el siguiente: se pide el 1 por su dirección.
  await page.goto(`${CHECKLIST}#paso-1`)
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

test('con Premium, el logro se marca entero de una vez, y «Deshacer» deja lo que había', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(ACHIEVEMENT)
  await markButton(page).click()
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')

  const every = page.locator('.lo__every')
  await every.click()
  await expect(page.locator('.lo-quest[data-done]')).toHaveCount(3)
  await expect(every).toHaveText('Todas hechas')
  await expect(page.locator('.qhead__done')).toContainText('Completo')
  await expect(page.locator('#fin').getByRole('button', { name: /^Desmarcar/ })).toContainText(
    'Logro completo',
  )
  await expect(page.locator('.lo__left')).toHaveText('No te falta nada para este logro.')
  expect(Object.keys((await stored(page)).quests)).toEqual(
    expect.arrayContaining(['1975', '1976', '1977']),
  )

  // La que ya estaba hecha sigue hecha.
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.locator('.lo-quest[data-done]')).toHaveCount(1)
  await expect(unmarkButton(page)).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

test('con cuenta gratis, el candado va en la guía de misión; en la de un Dofus y en el logro, nada', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(GUIDE)
  await expect(page.locator('.qd__btn--on')).toBeHidden()
  await expect(page.locator('.qhead__mark')).toBeHidden()
  // Un solo mensaje, bajo el final de la guía, y ningún candado más.
  await expect(page.getByText(LOCK_GUIDE)).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Esta guía, encima del juego' })
      .getByRole('link', { name: 'Ver Premium' }),
  ).toHaveAttribute('href', '/premium')
  await expect(page.locator('.qd-lock')).toHaveCount(0)

  await page.goto(`/${seedDofus.ocre.slug}`)
  await expect(page.locator('.dquest').first()).toBeVisible()
  await expect(page.locator('.qd-lock, .dquest__ck, .dwho:visible')).toHaveCount(0)

  await page.goto(ACHIEVEMENT)
  await page.waitForLoadState('networkidle')
  await expect(
    page
      .locator('main')
      .getByText(/Premium/)
      .filter({ visible: true }),
  ).toHaveCount(0)
  await expect(page.locator('.lq-done, .lo__every, .play-now')).toHaveCount(0)
  await expect(page.locator('.qd__btn--on')).toBeHidden()
  await context.close()
})

test('sin Premium, la guía de Dofus no lleva candado ni nada de la isla', async ({ page }) => {
  await page.goto(`/${seedDofus.ocre.slug}`)
  await expect(page.locator('.dquest').first()).toBeVisible()
  await expect(page.locator('.qd-lock, .dwho:visible')).toHaveCount(0)
})

test('sin sesión, el mismo candado y nada de la isla de Premium', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })
  await page.goto(GUIDE)
  await expect(page.getByText(LOCK_GUIDE)).toBeVisible()
  await expect(page.locator('.qd__btn--on')).toBeHidden()
  await page.goto(ACHIEVEMENT)
  await expect(
    page
      .locator('main')
      .getByText(/Premium/)
      .filter({ visible: true }),
  ).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  const bodies = await Promise.all(
    scripts.map((url) =>
      page.request
        .get(url)
        .then((r) => r.text())
        .catch(() => ''),
    ),
  )
  // Lo que busca quest-done-island.ts (MARKED), que solo se baja con Premium.
  expect(bodies.some((body) => body.includes('[data-qdone], [data-q], .mt-who'))).toBe(false)
  // Y lo propio del logro (achievement-progress.ts).
  expect(bodies.some((body) => body.includes('lo-quest__team'))).toBe(false)
})

// La barra fija del móvil (propuesta D): solo Premium y solo en pantallas estrechas.
const dock = (page: Page) => page.locator('.qdock')

test('con Premium en el móvil: la barra marca, se esconde en el final y con la misión hecha; en el ordenador no sale', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto(GUIDE)
  await expect(dock(page)).toBeVisible()
  await expect(page.locator('.qhead__mark')).toBeHidden()
  await expect(dock(page).getByRole('link', { name: 'Ir al final' })).toHaveAttribute(
    'href',
    '#fin',
  )

  // Al llegar al final de la guía, la barra se va.
  await page.locator('#fin').scrollIntoViewIfNeeded()
  await expect(dock(page)).toBeHidden()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(dock(page)).toBeVisible()

  // Marcar desde la barra: la misión sale hecha y la barra se esconde.
  await dock(page).getByRole('button', { name: 'Marcar la misión como hecha' }).click()
  expect((await stored(page)).quests[QUEST_ID]).toMatchObject({ o: 'done' })
  await expect(dock(page)).toBeHidden()
  // La marca «✓ Hecha» bajo el título lleva al final de la guía.
  await expect(page.locator('.qhead__done')).toBeVisible()
  await expect(page.locator('.qhead__done')).toHaveAttribute('href', '#fin')

  // En el ordenador lo dice el botón de la cabecera.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(dock(page)).toBeHidden()
  await expect(page.locator('.qhead__done')).toBeHidden()
  await expect(page.locator('.qhead__mark')).toHaveText('Hecha')
  await context.close()
})

test('con cuenta gratis y sin sesión no hay barra en el móvil', async ({
  playwright,
  browser,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto(GUIDE)
  await expect(page.getByText(LOCK_GUIDE)).toBeVisible()
  await expect(dock(page)).toBeHidden()
  const { context, page: free } = await signedInBrowser(playwright, browser)
  await free.setViewportSize({ width: 390, height: 800 })
  await free.goto(GUIDE)
  await expect(free.getByText(LOCK_GUIDE)).toBeVisible()
  await expect(dock(free)).toBeHidden()
  await context.close()
})
