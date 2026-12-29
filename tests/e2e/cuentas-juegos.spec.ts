import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { gameImage } from '../../src/lib/games/images'
import { ROUNDS } from '../../src/lib/games/rules'
import { signedInBrowser } from './fixtures/cuentas-personaje'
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
    if (!/\/api\/juegos\/(partida|respuesta|reto)$/.test(response.url())) return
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

test('con cuenta: el reto del mapa, con ratón y teclado, y su puesto en la clasificación', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await withImages(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Herramientas', exact: true }).click()
  await page
    .locator('#menu-comunidad')
    .getByRole('link', { name: /^Juegos/ })
    .click()
  await expect(page).toHaveURL(/\/juegos$/)
  const card = page.getByRole('region', { name: 'Adivina el mapa' })
  await card.getByRole('link', { name: 'Jugar el reto de hoy' }).click()

  const world = page.getByRole('application', { name: /^Mapamundi/ })
  await expect(world).toBeVisible()
  // La dirección se queda sin la orden de empezar: recargar no empieza otra.
  await expect(page).toHaveURL(/\/juegos\/mapa$/)
  const confirm = page.getByRole('button', { name: 'Confirmar' })
  await expect(confirm).toBeDisabled()
  for (let round = 0; round < ROUNDS; round++) {
    await expect(page.locator('.jg-hud')).toContainText(`${round + 1} de ${ROUNDS}`)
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
    if (round === 1) {
      // Recargar no pierde el reto: sigue en la ronda que toca.
      await page.goto('/juegos')
      await card.getByRole('link', { name: 'Seguir con el reto de hoy' }).click()
    } else {
      await next.click()
    }
  }
  await expect(page.getByRole('heading', { level: 1, name: /^Reto del \d+ de / })).toBeVisible()
  // Las tres rondas desde que lo retomó.
  await expect(page.locator('main li')).toHaveCount(3)
  await expect(page.getByText(/^Vas \d+\.º en la clasificación de /)).toBeVisible()
  expect(await violations(page)).toEqual([])
  await page.getByRole('link', { name: 'Ver la clasificación' }).click()
  const ranking = page.getByRole('region', { name: 'Clasificación del mes' })
  await expect(ranking.getByRole('listitem').filter({ hasText: 'Lin (tú)' })).toHaveCount(1)
  for (const mode of ['dark', 'light'] as const) {
    await page.evaluate((to) => (document.documentElement.dataset.mode = to), mode)
    expect(await violations(page), mode).toEqual([])
  }

  // Hoy ya no se ofrece, ni aquí ni pidiéndolo por su dirección.
  await page.goto('/juegos')
  await expect(card.getByRole('link', { name: 'Jugar el reto de hoy' })).toHaveCount(0)
  await expect(card).toContainText('Mañana hay otro.')
  await page.goto('/juegos/mapa?modo=reto')
  await expect(page.getByRole('heading', { name: 'Ya jugaste el reto de hoy' })).toBeVisible()
  await context.close()
})

test('sin cuenta: el reto pide entrar, y la partida libre sigue abierta', async ({ page }) => {
  await withImages(page)
  await page.goto('/juegos/mapa')
  await page.getByRole('link', { name: 'Jugar el reto de hoy' }).click()
  await expect(page.getByRole('heading', { name: 'Entra para jugar el reto de hoy' })).toBeVisible()
  const back = `next=${encodeURIComponent('/juegos/mapa?modo=reto')}`
  const main = page.getByRole('main')
  for (const [name, path] of [
    ['Crear cuenta', '/entrar/registro'],
    ['Entrar', '/entrar'],
  ] as const) {
    await expect(main.getByRole('link', { name })).toHaveAttribute('href', `${path}?${back}`)
  }
  expect(await violations(page)).toEqual([])
  await main.getByRole('button', { name: 'Partida libre' }).click()
  await expect(page.getByRole('application', { name: /^Mapamundi/ })).toBeVisible()
})

test('sin cuenta: un fallo y un acierto del monstruo, y otra partida libre', async ({ page }) => {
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

  // Otra, y las que quiera: no se acaban.
  await page.goto('/juegos/monstruo?modo=libre')
  await expect(field).toBeVisible()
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
    data: { game: 'mapa' },
    headers: { origin: process.env.E2E_ACCOUNTS_URL! },
  })
  expect(started.status()).toBe(200)
  const text = await started.text()
  const { round } = JSON.parse(text)
  const [id, , , subArea] = pool('map').find(([one]) => gameImage('mapa', +one!) === round.image)!
  expect(text).not.toContain(String(subArea))
  expect(text).not.toMatch(new RegExp(`\\b${id}\\b`))
})
