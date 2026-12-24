import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { gameImage } from '../../src/lib/games/images'
import { FREE_GAMES, ROUNDS } from '../../src/lib/games/rules'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { scriptKb } from './fixtures/peso'

// Los juegos (/juegos; DESIGN.md, Games), contra el servidor de cuentas: es el que tiene la clave
// con la que se sellan las partidas. Sus imágenes viven en el almacenamiento, que aquí no hay: se
// contesta con las dos de la entrada, y la respuesta sale del nombre del archivo, como en el
// servidor.
const pool = (game: 'map' | 'monster'): (string | number)[][] =>
  JSON.parse(readFileSync(`src/lib/games/${game}-pool.json`, 'utf8'))
const monsters = new Map(pool('monster').map(([id, name]) => [gameImage('pixeles', +id!), name]))

/** Las imágenes, sin almacenamiento, y la que toca en cada ronda. */
async function withImages(page: Page): Promise<{ image: string }> {
  const now = { image: '' }
  const [webp, png] = await Promise.all(
    ['mapa-480.webp', 'monstruo.png'].map((file) => readFile(`public/img/juegos/${file}`)),
  )
  await page.route(/\/juegos\/((mapas|pixeles|monstruos)\/|mundo-)/, (route) => {
    const strip = route.request().url().includes('/pixeles/')
    return route.fulfill({
      contentType: strip ? 'image/png' : 'image/webp',
      body: strip ? png : webp,
    })
  })
  page.on('response', async (response) => {
    if (!/\/api\/juegos\/(partida|respuesta)$/.test(response.url())) return
    const body = await response.json().catch(() => null)
    if (body?.round) now.image = body.round.image
  })
  return now
}

const violations = async (page: Page) => {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )
  const { violations } = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return violations
}

test('sin cuenta: el reto del mapa, con la marca puesta con el ratón y con el teclado', async ({
  page,
}) => {
  await withImages(page)
  await page.goto('/juegos')
  const card = page.getByRole('region', { name: 'Adivina el mapa' })
  await expect(card).toContainText(`Te quedan ${FREE_GAMES} de ${FREE_GAMES} partidas libres hoy.`)
  await card.getByRole('link', { name: 'Jugar el reto de hoy' }).click()

  const world = page.getByRole('application', { name: /^Mapamundi/ })
  await expect(world).toBeVisible()
  // La dirección se queda sin la orden de empezar: recargar no empieza otra.
  await expect(page).toHaveURL(/\/juegos\/mapa$/)
  const confirm = page.getByRole('button', { name: 'Confirmar' })
  await expect(confirm).toBeDisabled()
  for (let round = 0; round < ROUNDS; round++) {
    await expect(page.locator('.jg-shot[data-state=shown]')).toBeVisible()
    if (round === 0) {
      await world.click({ position: { x: 120, y: 120 } })
      await expect(page.getByText(/^Tu marca está en \[-?\d+,-?\d+\]\.$/)).toBeVisible()
      for (const mode of ['dark', 'light'] as const) {
        await page.evaluate((to) => (document.documentElement.dataset.mode = to), mode)
        expect(await violations(page), mode).toEqual([])
      }
      await confirm.click()
    } else {
      await world.focus()
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Enter')
    }
    const next = page.getByRole('button', {
      name: round < ROUNDS - 1 ? 'Siguiente' : 'Ver el resultado',
    })
    await expect(next).toBeVisible()
    await next.click()
  }
  await expect(page.getByRole('heading', { level: 1, name: /^Reto del \d+ de / })).toBeVisible()
  await expect(page.locator('main li')).toHaveCount(ROUNDS)

  // Hoy ya no se ofrece, ni aquí ni pidiéndolo por su dirección, y las libres siguen enteras.
  await page.goto('/juegos')
  await expect(card.getByRole('link', { name: 'Jugar el reto de hoy' })).toHaveCount(0)
  await expect(card).toContainText('Mañana hay otro.')
  await expect(card).toContainText(`Te quedan ${FREE_GAMES} de ${FREE_GAMES}`)
  await page.goto('/juegos/mapa?modo=reto')
  await expect(page.getByRole('heading', { name: 'Ya jugaste el reto de hoy' })).toBeVisible()
})

test('sin cuenta: un fallo y un acierto del monstruo, y al gastar las partidas libres sale el límite', async ({
  page,
}) => {
  const now = await withImages(page)
  await page.goto('/juegos/monstruo')
  await page.getByRole('link', { name: 'Partida libre' }).click()
  const field = page.getByRole('combobox', { name: 'Nombre del monstruo' })
  await expect(field).toBeVisible()
  await expect.poll(() => monsters.has(now.image)).toBe(true)
  const name = String(monsters.get(now.image))
  const wrong = name === 'Tofu Real' ? 'Jalató Real' : 'Tofu Real'

  await field.fill(wrong)
  await field.press('Enter')
  await expect(page.getByText(`No es ${wrong}.`)).toBeVisible()
  // Se elige de la lista, escrito sin mayúsculas.
  await field.fill(name.toLowerCase())
  await page.getByRole('option', { name, exact: true }).click()
  await expect(page.locator('.jg-act strong')).toHaveText(/ puntos$/)
  await expect(page.locator('.jg-act strong')).toContainText(`${name}. `)
  expect(await violations(page)).toEqual([])

  for (let game = 1; game < FREE_GAMES; game++) {
    await page.goto('/juegos/monstruo?modo=libre')
    await expect(field).toBeVisible()
  }
  await page.goto('/juegos/monstruo?modo=libre')
  await expect(
    page.getByRole('heading', { name: `Ya jugaste tus ${FREE_GAMES} partidas libres de hoy` }),
  ).toBeVisible()
  expect(await violations(page)).toEqual([])
  // El otro juego tiene las suyas.
  await page.goto('/juegos')
  await expect(page.getByRole('region', { name: 'Adivina el mapa' })).toContainText(
    `Te quedan ${FREE_GAMES} de ${FREE_GAMES}`,
  )
})

test('con Premium las partidas libres no se acaban', async ({ playwright, browser }) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, {
    character: null,
    serviceWorkers: 'block',
  })
  await grantPremium(email)
  await withImages(page)
  await page.goto('/juegos')
  await expect(page.getByText('Partidas libres sin límite, con tu Premium.')).toHaveCount(2)
  for (let game = 0; game <= FREE_GAMES; game++) {
    const started = await page.request.post('/api/juegos/partida', {
      data: { game: 'mapa', mode: 'libre' },
      headers: { origin: new URL(page.url()).origin },
    })
    expect(started.status(), `partida ${game + 1}`).toBe(200)
  }
  await context.close()
})

test('la partida solo baja al jugar', async ({ page }) => {
  await withImages(page)
  await page.goto('/juegos/mapa', { waitUntil: 'networkidle' })
  const before = await scriptKb(page)
  await page.getByRole('link', { name: 'Partida libre' }).click()
  await expect(page.getByRole('application', { name: /^Mapamundi/ })).toBeVisible()
  expect(await scriptKb(page)).toBeGreaterThan(before + 3)
})

test('la respuesta nunca viaja antes de contestar', async ({ request }) => {
  const started = await request.post('/api/juegos/partida', {
    data: { game: 'mapa', mode: 'libre' },
    headers: { origin: process.env.E2E_ACCOUNTS_URL! },
  })
  expect(started.status()).toBe(200)
  const text = await started.text()
  const { round } = JSON.parse(text)
  const [id, , , subArea] = pool('map').find(([one]) => gameImage('mapa', +one!) === round.image)!
  expect(text).not.toContain(String(subArea))
  expect(text).not.toMatch(new RegExp(`\\b${id}\\b`))
})
