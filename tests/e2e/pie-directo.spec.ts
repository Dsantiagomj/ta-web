import { expect, test } from '@playwright/test'

import { LIVE_API_PATH } from '../../src/lib/site/live.ts'

// La tarjeta de Torre del pie (DESIGN.md, Layout: Footer): las páginas se guardan un día, así
// que el pie pregunta a /api/directo en el navegador cuando se acerca a la pantalla. Las
// pruebas apagan el worker (TWITCH_LIVE_URL=off): el directo se simula en la ruta.

const PAGE = '/checklists'

test('/api/directo responde sin directo con el worker apagado, en caché un minuto', async ({
  request,
}) => {
  const res = await request.get(LIVE_API_PATH)
  expect(res.status()).toBe(200)
  expect(res.headers()['cache-control']).toBe('public, max-age=60, s-maxage=60')
  expect(await res.json()).toEqual({ live: false })
})

test('sin directo, la tarjeta dice dónde emite Torre', async ({ page }) => {
  const asked = page.waitForResponse((res) => res.url().endsWith(LIVE_API_PATH))
  await page.goto(PAGE)
  const card = page.locator('footer .live-card')
  await card.scrollIntoViewIfNeeded()
  await asked
  await expect(card).toContainText('Directos en Twitch y en Kick')
  await expect(card).not.toHaveClass(/live-card--on/)
  await expect(card.locator('a')).toHaveCount(0)
})

test('en directo, la tarjeta lleva a su Twitch con el título del directo', async ({ page }) => {
  await page.route(`**${LIVE_API_PATH}`, (route) =>
    route.fulfill({ json: { live: true, title: 'Rush de todos los Dofus' } }),
  )
  await page.goto(PAGE)
  const card = page.locator('footer .live-card')
  await card.scrollIntoViewIfNeeded()
  await expect(card).toHaveClass(/live-card--on/)
  const link = card.getByRole('link', { name: /Torre está en directo/ })
  await expect(link).toHaveAttribute('href', 'https://www.twitch.tv/torrentearcano')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(card).toContainText('«Rush de todos los Dofus»')
})

test('el título del directo se lee entero en cualquier ancho, y el enlace lo dice', async ({
  page,
}) => {
  // 140 caracteres: el tope de Twitch.
  const title =
    'Rush de todos los Dofus desde cero, día 12: terminamos el Dofus Turquesa, preparamos el de los Hielos y contesto a vuestras dudas del parche'
  await page.route(`**${LIVE_API_PATH}`, (route) => route.fulfill({ json: { live: true, title } }))
  await page.goto(PAGE)
  const card = page.locator('footer .live-card')
  await card.scrollIntoViewIfNeeded()
  await expect(card.getByRole('link')).toHaveAccessibleDescription(`«${title}»`)
  const text = card.locator('.live-card__d')
  for (const width of [2560, 1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await text.evaluate((el) => el.scrollHeight - el.clientHeight), `${width} px`).toBe(0)
  }
})
