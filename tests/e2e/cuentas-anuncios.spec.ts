import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { formatDefects, lintLayout } from './layout-lint.ts'
import { seedGuide } from './seed/guides'

// La página del tablero de anuncios (C1; DESIGN.md, Notice board). Cada prueba busca en un servidor
// distinto, también de los de cuentas-tablero.spec.ts: la base se comparte.

const QUEST = '1976'
const row = (page: Page, name: string) => page.locator('.tb-panes__l .tb-ad', { hasText: name })

test.afterEach(({ playwright }) => removePublished(playwright))

/** Quieta, sin fallos de accesibilidad ni de maquetación. */
async function sound(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity)
      .every((one) => one.playState !== 'running'),
  )
  const { violations } = await new AxeBuilder({ page }).include('.tb-page').analyze()
  expect(violations).toEqual([])
  // Lo que se escribe va pegado abajo, sobre la conversación que se desliza: aquí, en su sitio.
  const rest = await page.addStyleTag({ content: '.tb-say { position: static !important }' })
  expect(formatDefects(await lintLayout(page))).toBe('')
  await rest.evaluate((style) => (style as HTMLStyleElement).remove())
}

test('sin cuenta lleva a entrar y vuelve a lo mismo, sin una petición al tablero', async ({
  page,
}) => {
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await page.goto('/tablero?ver=mios')
  await expect(page).toHaveURL(/\/entrar\?next=%2Ftablero%3Fver%3Dmios$/)
  expect(asked.filter((path) => path.startsWith('/api/tablero'))).toEqual([])
})

test('en pantalla ancha, la lista y el anuncio a la vez, los filtros y la respuesta', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const kiwi = { name: 'Kiwi', server: 'Imagiro', gender: 'm', breedId: 8 }
  const { id } = await publish(playwright, browser, kiwi, { ref: QUEST, body: 'A las nueve.' })
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Imagiro', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 1440, height: 900 })

  // Se llega por el menú de la cuenta.
  await page.goto('/')
  await page.locator('.acct-btn').click()
  await page.locator('.acct-menu').getByRole('link', { name: 'Tablero' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tablero' })).toBeVisible()
  await expect(page).toHaveURL(`/tablero?anuncio=${id}`)
  await expect(page.locator('.tb-panes__r')).toContainText('A las nueve.')
  await sound(page)

  // Con movimiento reducido, el menú «…» también recibe el foco.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Más opciones: Kiwi', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Reportar' }).first()).toBeFocused()
  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  // Al filtrar, al lado no queda un anuncio que no cumple los filtros.
  await page.getByLabel('Qué buscan').selectOption('Mazmorras')
  await expect(page.locator('.tb-panes__l')).toContainText(
    'Ningún anuncio con estos filtros en Imagiro.',
  )
  await expect(page.locator('.tb-panes__r')).toContainText('Elige un anuncio')
  await expect(page).toHaveURL('/tablero')
  await page.getByRole('button', { name: 'Quitar filtros' }).click()
  await expect(page.locator('.tb-panes__r')).toContainText('A las nueve.')
  await page.getByLabel('Buscar mazmorra, misión o paso').fill(seedGuide.title.slice(0, 5))
  await expect(row(page, 'Kiwi')).toBeVisible()

  await page.getByLabel('Tu nivel').fill('200')
  await page.getByLabel('Tu respuesta').fill('Voy contigo.')
  await page.getByRole('button', { name: 'Responder' }).click()
  await expect(page.locator('.tb-msgs')).toContainText('Voy contigo.')
  await expect(page.getByLabel('Tu mensaje')).toBeInViewport()
  await page.getByRole('button', { name: 'Los míos' }).click()
  await expect(row(page, 'Kiwi')).toBeVisible()
  await expect(page).toHaveURL('/tablero?ver=mios')

  // Al llegar, la conversación baja a lo último sin mover la página.
  await page.setViewportSize({ width: 1440, height: 520 })
  await page.goto(`/tablero?ver=mios&anuncio=${id}`)
  await expect(page.locator('.tb-msgs')).toContainText('Voy contigo.')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await context.close()
})

test('en el móvil el anuncio ocupa la pantalla y el botón de atrás vuelve a la lista', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const kiwi = { name: 'Kiwi', server: 'Tylezia', gender: 'm', breedId: 8 }
  await publish(playwright, browser, kiwi, { ref: QUEST, body: 'Busco un sanador.' })
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Tylezia', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/tablero')
  await expect(row(page, 'Kiwi')).toBeVisible()
  await sound(page)

  const open = row(page, 'Kiwi').getByRole('button')
  await open.click()
  await expect(page.getByRole('heading', { name: 'Anuncio', exact: true })).toBeFocused()
  await expect(page.locator('.tb-panes__l')).toBeHidden()
  await expect(page.locator('.tb-panes__r')).toContainText('Busco un sanador.')
  await sound(page)
  await page.goBack()
  await expect(open).toBeFocused()
  await expect(page).toHaveURL('/tablero')

  await open.click()
  await page.getByRole('button', { name: 'Todos los anuncios' }).click()
  await expect(open).toBeFocused()
  // Recargar con un anuncio abierto lo enseña otra vez, y desde ahí también se vuelve.
  await open.click()
  await page.reload()
  await expect(page.locator('.tb-panes__r')).toContainText('Busco un sanador.')
  await page.getByRole('button', { name: 'Todos los anuncios' }).click()
  await expect(row(page, 'Kiwi')).toBeVisible()
  await context.close()
})

test('con Premium se publica buscando para qué, sin venir de ningún paso', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, email } = await signedInBrowser(playwright, browser, {
    character: { name: 'Nara', server: 'Salar', gender: 'f', breedId: 4 },
  })
  await grantPremium(email)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/tablero')
  await expect(page.locator('.tb-panes__l')).toContainText('Nadie busca gente en Salar.')
  await page.getByRole('button', { name: 'Publicar anuncio' }).click()
  await expect(page.getByRole('heading', { name: 'Nuevo anuncio' })).toBeFocused()
  await page.getByLabel('Para qué').fill(seedGuide.title)
  await page.locator('.tb-found button', { hasText: 'Misión' }).first().click()
  await page.getByLabel('Tu nivel').fill('180')
  await sound(page)
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.locator('.tb-panes__r')).toContainText('Aún no responde nadie.')
  await expect(row(page, 'Nara')).toBeVisible()
  await expect(page).toHaveURL(/\/tablero\?anuncio=/)

  await page.getByRole('button', { name: 'Más opciones: tu anuncio' }).click()
  await page.getByRole('menuitem', { name: 'Borrar anuncio' }).click()
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(page.locator('.tb-panes__l')).toContainText('Nadie busca gente en Salar.')
  await context.close()
})
