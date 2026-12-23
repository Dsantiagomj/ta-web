import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// El tablero de anuncios (C1, DESIGN.md, Notice board) en un paso de checklist y en una guía. La
// semilla: la misión «Seis pies bajo tierra» (DofusDB 1976) está en el paso 1 del Nebuloso y tiene
// guía, así que un anuncio suyo sale en los dos sitios. Cada prueba busca en un servidor distinto:
// la base se comparte y un anuncio de otra prueba no puede contarse aquí.

const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const GUIDE = `/${seedGuide.slug}`
const QUEST = '1976'

const button = (page: Page) => page.locator('.tb-open:visible')
const panel = (page: Page) => page.getByRole('dialog', { name: 'Buscar gente' })

test.afterEach(({ playwright }) => removePublished(playwright))

/** El JavaScript que la página bajó hasta ahora, en KB de 1000 bytes, como lo cuenta Lighthouse. */
const scriptKb = (page: Page) =>
  page.evaluate(
    () =>
      (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
        .filter(({ name }) => new URL(name).pathname.endsWith('.js'))
        .reduce((total, { transferSize }) => total + transferSize, 0) / 1000,
  )

/**
 * Sin fallos de accesibilidad en el panel, tal como está. Axe mide el color con la opacidad del
 * momento: se espera a que acaben las animaciones.
 */
async function noViolations(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity)
      .every((one) => one.playState !== 'running'),
  )
  const { violations } = await new AxeBuilder({ page }).include('.tb-panel').analyze()
  expect(violations).toEqual([])
}

test('sin cuenta el tablero no existe: ni botón, ni petición, ni su código', async ({ page }) => {
  const asked: string[] = []
  const code: Promise<string>[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('.js')) {
      code.push(response.text().catch(() => ''))
    }
  })
  for (const url of [CHECKLIST, GUIDE]) {
    await page.goto(url, { waitUntil: 'networkidle' })
    await expect(page.locator('[data-board-step], [data-board-guide]').first()).toBeAttached()
    await expect(page.locator('.tb-open')).toHaveCount(0)
  }
  expect(asked.filter((path) => path.startsWith('/api/tablero'))).toEqual([])
  const scripts = await Promise.all(code)
  expect(scripts.length).toBeGreaterThan(0)
  expect(scripts.filter((text) => text.includes('/api/tablero'))).toEqual([])
})

test('un miembro ve quién busca gente en el paso y en la guía, y el foco vuelve al botón', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  await publish(
    playwright,
    browser,
    { name: 'Kiwi', server: 'Brial', gender: 'm', breedId: 8 },
    { ref: QUEST, body: 'Voy esta noche a las nueve.' },
  )
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Brial', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.goto(`${CHECKLIST}#paso-1`)
  await expect(button(page)).toHaveAccessibleName('Alguien busca gente para este paso')
  await button(page).click()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page).getByRole('heading', { name: 'Buscar gente' })).toBeFocused()
  await expect(button(page)).toHaveAttribute('aria-expanded', 'true')
  const row = panel(page).locator('.tb-ad')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('Kiwi')
  await expect(row).toContainText(`Misión: ${seedGuide.title}`)
  await expect(row).toContainText('Voy esta noche a las nueve.')
  await expect(row).toContainText('Faltan 2')
  await noViolations(page)

  // Los suyos: una cuenta gratis no publica, así que solo habla de responder.
  await panel(page).getByRole('button', { name: 'Los míos' }).click()
  await expect(panel(page)).toContainText('Aquí quedan los anuncios que respondas.')

  // Al elegir otro paso, el panel enseña los de ese.
  await page.locator('.ck-list a[data-pick="2"]').first().click()
  await expect(panel(page)).toContainText('Todavía nadie busca gente para este paso.')
  await expect(button(page)).toHaveAccessibleName('Buscar gente para este paso')
  await panel(page).getByRole('button', { name: 'Cerrar' }).focus()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(button(page)).toBeFocused()

  await page.goto(GUIDE)
  await expect(button(page)).toHaveAccessibleName('Alguien busca gente para esta misión')
  await button(page).click()
  await expect(panel(page).locator('.tb-ad')).toHaveCount(1)
  await context.close()
})

test('publicar, responder, sumar, quitar y reabrir, entre dos cuentas', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const kiwi = await signedInBrowser(playwright, browser, {
    character: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 8 },
  })
  await grantPremium(kiwi.email)
  const lin = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Draconiros', gender: 'f', breedId: 4 },
  })
  await kiwi.page.setViewportSize({ width: 1440, height: 900 })
  await lin.page.setViewportSize({ width: 390, height: 844 })
  const author = panel(kiwi.page)
  const guest = panel(lin.page)

  // Sin nadie, el formulario ya está ahí, y pide el nivel la primera vez.
  await kiwi.page.goto(GUIDE)
  await button(kiwi.page).click()
  await author.getByRole('button', { name: 'Publicar' }).click()
  await expect(author.getByRole('alert')).toHaveText('Pon tu nivel, de 1 a 200.')
  await expect(author.getByLabel('Tu nivel')).toBeFocused()
  await noViolations(kiwi.page)
  await author.getByLabel('Tu nivel').fill('200')
  await author.getByRole('button', { name: 'Uno menos' }).click()
  await author.getByLabel('Mensaje').fill('Esta noche a las nueve.')
  await author.getByRole('button', { name: 'Publicar' }).click()
  await expect(author.getByRole('heading', { name: 'Conversación' })).toBeFocused()
  await expect(author.locator('.toast')).toHaveText(
    'Publicado. Te avisamos cuando alguien responda.',
  )
  await expect(author).toContainText('Tú, con Kiwi')
  // Con la conversación delante lo leería en cuanto llega (cuentas-vivo.spec.ts): se va a otra parte.
  await kiwi.page.goto('/novedades')

  // Una cuenta gratis no publica, pero responde; el nivel queda guardado con su personaje.
  await lin.page.goto(GUIDE)
  await button(lin.page).click()
  await guest.getByRole('button', { name: 'Publicar anuncio' }).click()
  await expect(guest).toContainText('Publicar anuncios es de Premium')
  await guest.getByRole('button', { name: 'Ver quién busca gente' }).click()
  await guest.getByRole('button', { name: /Kiwi/ }).click()
  await expect(guest).toContainText('Esta noche a las nueve.')
  await noViolations(lin.page)
  await guest.getByLabel('Tu nivel').fill('186')
  await guest.getByPlaceholder('O escribe cuándo puedes').fill('Me apunto.')
  await guest.getByRole('button', { name: 'Responder' }).click()
  await expect(guest.getByRole('heading', { name: 'Conversación' })).toBeVisible()
  await expect(guest.locator('.tb-msg')).toHaveText(/Me apunto\./)
  await expect(guest.getByLabel('Tu nivel')).toHaveCount(0)

  // Al volver a entrar, el autor llega directo a su anuncio, con lo nuevo marcado, y suma a Lin.
  await kiwi.page.goto(GUIDE)
  await expect(button(kiwi.page)).toHaveAccessibleName(/^Te respondieron/)
  await button(kiwi.page).click()
  await expect(author.locator('.tb-new')).toBeVisible()
  await expect(author.locator('.tb-msg')).toContainText('186')
  // También sale en la tarjeta del anuncio (cuentas-unirse.spec.ts).
  const messages = author.getByRole('list', { name: 'Conversación' })
  await messages.getByRole('button', { name: 'Sumar a Lin' }).click()
  await expect(author).toContainText('Sumaste a Lin al grupo')
  await author.getByRole('button', { name: 'Grupo completo' }).click()
  await author.getByRole('button', { name: 'Sí, completo' }).click()
  await expect(author).toContainText('Grupo completo.')
  await noViolations(kiwi.page)

  // La quita: su plaza queda libre, el grupo sigue completo y ella lee, pero no escribe.
  await author.getByRole('button', { name: 'Más opciones: tu anuncio' }).click()
  await author.getByRole('menuitem', { name: 'Quitar a Lin del grupo' }).click()
  await author.getByRole('button', { name: 'Quitar', exact: true }).click()
  await expect(author).toContainText('quedó una plaza libre. Ábrelo')
  await expect(author).toContainText('El grupo cambió: quedó una plaza libre')
  const mine = async () => {
    await lin.page.reload()
    await button(lin.page).click()
    await guest.getByRole('button', { name: 'Los míos' }).click()
    await guest.locator('.tb-ad button').click()
  }
  await mine()
  await expect(guest).toContainText('puedes leer la conversación, pero no escribir')
  await expect(guest.getByRole('textbox')).toHaveCount(0)
  await author.getByRole('button', { name: 'Volver a abrir' }).click()
  await expect(author.getByRole('button', { name: 'Grupo completo' })).toBeVisible()
  await mine()
  await expect(guest).toContainText('Puedes seguir escribiendo')
  await guest.getByPlaceholder('Escribe un mensaje').fill('¿Y mañana?')
  await guest.getByRole('button', { name: 'Enviar' }).click()
  await expect(guest.locator('.tb-msg')).toHaveCount(2)

  // Borrarlo se lo lleva todo.
  await author.getByRole('button', { name: 'Más opciones: tu anuncio' }).click()
  await author.getByRole('menuitem', { name: 'Borrar anuncio' }).click()
  await author.getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(author.getByRole('heading', { name: 'Buscar gente' })).toBeVisible()
  await expect(author).toContainText('Todavía nadie busca gente para esta misión.')
  await kiwi.context.close()
  await lin.context.close()
})

test('reportar un anuncio, bloquear a quien lo publicó y desbloquearlo en Mi cuenta', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  await publish(
    playwright,
    browser,
    { name: 'Tormo', server: 'Kourial', gender: 'm', breedId: 8 },
    { ref: QUEST, body: 'Vendo kamas.' },
  )
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Kourial', gender: 'f', breedId: 4 },
  })
  await page.goto(GUIDE)
  await button(page).click()
  await panel(page).getByRole('button', { name: /Tormo/ }).click()
  const options = panel(page).getByRole('button', { name: 'Más opciones: Tormo' })
  await options.click()
  await panel(page).getByRole('menuitem', { name: 'Reportar anuncio' }).click()
  const dialog = page.locator('.tb-dlg')
  await expect(dialog).toBeVisible()
  await noViolations(page)
  // Escape cierra solo el diálogo, y el foco vuelve al menú que lo abrió.
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(panel(page)).toBeVisible()
  await expect(options).toBeFocused()
  await options.click()
  await panel(page).getByRole('menuitem', { name: 'Reportar anuncio' }).click()
  await dialog.getByLabel('Spam o publicidad').check()
  await dialog.getByRole('button', { name: 'Reportar' }).click()
  await expect(dialog).toBeHidden()
  await options.click()
  await expect(panel(page).getByRole('menuitem', { name: 'Ya lo reportaste' })).toBeDisabled()

  await panel(page).getByRole('menuitem', { name: 'Bloquear a Tormo' }).click()
  await panel(page).getByRole('button', { name: 'Bloquear', exact: true }).click()
  await expect(panel(page)).toContainText('Todavía nadie busca gente para esta misión.')

  await page.goto('/cuenta/privacidad')
  await page.getByRole('button', { name: 'Desbloquear a Tormo' }).click()
  await expect(page.getByText('Desbloqueaste a Tormo.')).toBeVisible()
  await page.goto(GUIDE)
  await button(page).click()
  await expect(panel(page).getByRole('button', { name: /Tormo/ })).toBeVisible()
  await context.close()
})

test('en el móvil el panel sale encima de la hoja del paso y Escape vuelve a ella', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Rafal', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${CHECKLIST}#paso-1`)
  await button(page).click()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page)).toContainText('Todavía nadie busca gente para este paso.')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(button(page)).toBeFocused()
  await context.close()
})

// Lighthouse mide sin cuenta (DESIGN.md, Performance budgets) y no ve este coste: aquí se suma lo que
// el tablero le añade a una página con sesión, comparándola con la misma sin `board` en /api/me.
for (const [name, url] of [
  ['la guía', GUIDE],
  ['la checklist', `${CHECKLIST}#paso-1`],
] as const) {
  test(`con sesión, en ${name} el botón añade 3 KB como mucho, y el panel, 15 al abrirlo`, async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser, {
      serviceWorkers: 'block',
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.goto(url, { waitUntil: 'networkidle' })
    await expect(button(page)).toBeVisible()
    const withButton = await scriptKb(page)
    await button(page).click()
    await expect(panel(page)).toBeVisible()
    const withPanel = await scriptKb(page)

    await page.route('**/api/me', async (route) => {
      const response = await route.fetch()
      const { board: _board, ...me } = (await response.json()) as Record<string, unknown>
      await route.fulfill({ response, json: me })
    })
    await page.goto('about:blank')
    await page.goto(url, { waitUntil: 'networkidle' })
    await expect(page.locator('.acct-av').first()).toBeVisible()
    await expect(page.locator('.tb-open')).toHaveCount(0)
    const without = await scriptKb(page)

    expect(without).toBeGreaterThan(100)
    expect(withButton - without).toBeLessThanOrEqual(3)
    expect(withPanel - withButton).toBeLessThanOrEqual(15)
    await context.close()
  })
}

// Ninguna página con sesión cabe en los 155 KB de las demás, así que `/tablero` se compara con una
// que no trae código propio: el dueño aprobó un tope de 20 KB para lo suyo (2026-12-23).
test('la página del tablero añade 20 KB como mucho a una página con sesión', async ({
  playwright,
  browser,
}) => {
  const kiwi = { name: 'Kiwi', server: 'Hell Mina', gender: 'm', breedId: 8 }
  await publish(playwright, browser, kiwi, { ref: QUEST })
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Hell Mina', gender: 'f', breedId: 4 },
    serviceWorkers: 'block',
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  // Interceptar apaga la caché: si no, el código común de la segunda página cuenta como 0 KB.
  await page.route('**/*.js', (route) => route.continue())
  await page.goto('/novedades', { waitUntil: 'networkidle' })
  await expect(page.locator('.acct-av').first()).toBeVisible()
  const without = await scriptKb(page)
  await page.goto('/tablero', { waitUntil: 'networkidle' })
  // Con el primer anuncio abierto, que trae su parte.
  await expect(page.getByLabel('Tu respuesta')).toBeVisible()
  const board = await scriptKb(page)

  expect(without).toBeGreaterThan(100)
  expect(board).toBeGreaterThan(without)
  expect(board - without).toBeLessThanOrEqual(20)
  await context.close()
})
