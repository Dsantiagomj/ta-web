import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { Client } from 'pg'

import { E2E_DATABASE_URL } from '../../src/lib/db/dev-database.ts'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { seedGuide } from './seed/guides'

// PREM-14 (DESIGN.md, Saved guides): un miembro Premium guarda una guía, la lee sin red con la
// franja «Sin conexión», ve /sin-conexion en una página que no guardó, y al salir no queda
// nada en el dispositivo. El caché nunca guarda respuestas de la cuenta (/api, /cuenta).
// PREM-13: si Torre cambió una guía guardada después de la última visita, la cuenta avisa.

const guidePath = `/${seedGuide.slug}`

/** Una consulta en la base de las pruebas. */
async function query(sql: string, values: unknown[]): Promise<void> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(sql, values)
  } finally {
    await client.end()
  }
}

/** Premium por una concesión manual, escrita en la base de las pruebas. */
const grantPremium = (email: string) =>
  query(
    `insert into member_entitlement (member_id, source, plan, status)
     select id, 'manual', 'premium', 'active' from member where email = $1`,
    [email],
  )

/** Las direcciones guardadas en el Cache Storage de la página. */
const cachedUrls = (page: Page) =>
  page.evaluate(async () => {
    const urls: string[] = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      urls.push(...(await cache.keys()).map((request) => new URL(request.url).pathname))
    }
    return urls
  })

const saveButton = (page: Page) => page.locator('.qhead .sv-btn')

/**
 * Sin red de verdad: `setOffline` no corta las peticiones del service worker en Chromium, así
 * que además se abortan todas en el contexto (que sí ve las del worker).
 */
async function offline(context: BrowserContext, on: boolean): Promise<void> {
  await context.setOffline(on)
  if (on) await context.route('**/*', (route) => route.abort('internetdisconnected'))
  else await context.unrouteAll()
}

test('Premium: guarda la guía, la lee sin red y al salir no queda nada', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)

  await page.goto(guidePath)
  await expect(saveButton(page)).toHaveText('Guardar')
  await saveButton(page).click()
  await expect(page.getByText('Lista sin conexión en este dispositivo')).toBeVisible({
    timeout: 30_000,
  })
  await expect(saveButton(page)).toHaveAttribute('aria-pressed', 'true')

  const urls = await cachedUrls(page)
  expect(urls).toContain(guidePath)
  expect(urls).toContain('/sin-conexion')
  expect(urls.filter((url) => /^\/(api|cuenta|entrar|admin)(\/|$)/.test(url))).toEqual([])

  // Sin red: la copia guardada, con la franja arriba.
  await offline(context, true)
  await page.goto(guidePath)
  await expect(page.locator('.off-strip')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)

  // Una página que no guardó: /sin-conexion con la guía que sí tiene.
  await page.goto('/checklists')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no está guardada')
  await expect(page.getByRole('link', { name: seedGuide.title })).toHaveAttribute('href', guidePath)
  // El sitio del juego y el icono se guardaron con la hoja de la página.
  const saved = await cachedUrls(page)
  expect(saved.filter((url) => /\/zaap-\d+\.avif$/.test(url)).length).toBeGreaterThan(0)
  expect(saved).toContain('/img/game/mision.webp')

  // La red vuelve con la página abierta: lo dice y abre la que se buscaba.
  await offline(context, false)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ha vuelto la conexión')
  await page.getByRole('button', { name: 'Abrir la página' }).click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/conexión|guardada/)
  await expect(page).toHaveURL(/\/checklists$/)

  // Con red otra vez, la lista de la cuenta la marca como copia en este dispositivo.
  await offline(context, false)
  await page.goto('/guardadas')
  const row = page.locator('.mb-line', { hasText: seedGuide.title })
  await expect(row).toContainText('Sin conexión')

  // Salir borra las copias y el service worker.
  await page.getByRole('button', { name: /^Tu cuenta:/ }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible()
  await expect.poll(() => cachedUrls(page)).toEqual([])
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ta-web:offline'))).toBeNull()
  await context.close()
})

test('Premium: una guía guardada que Torre cambió avisa hasta que se abre', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(guidePath)
  await saveButton(page).click()
  await expect(saveButton(page)).toHaveAttribute('aria-pressed', 'true')
  // Salir antes de simular el cambio: la guía abierta marca como vista la actualización
  // si la sincronización que dispara «Guardar» la encuentra.
  await page.goto('about:blank')
  // La última visita, antes del último cambio de Torre (seedGuide.contentUpdatedAt).
  await query(
    `update member_saved_guide set seen_at = '2026-11-01T00:00:00Z'
     where member_id = (select id from member where email = $1)`,
    [email],
  )

  // En una página que no enseña la lista basta con /api/me: con las copias al día no se pide nada
  // más. La primera página tras guardar aún puede ponerse al día.
  const avatar = page.getByRole('button', { name: /^Tu cuenta:/ })
  await page.goto('/checklists', { waitUntil: 'networkidle' })
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  await page.goto('/checklists', { waitUntil: 'networkidle' })
  await expect(avatar).toHaveAccessibleName(/Torre actualizó guías que guardaste$/)
  expect(asked).toContain('/api/me')
  expect(asked).not.toContain('/api/guardadas')

  await page.goto('/guardadas')
  await expect(avatar).toHaveAccessibleName(/Torre actualizó guías que guardaste$/)
  await expect(page.locator('.acct-btn .acct-dot')).toBeVisible()
  await expect(page.locator('.mb-line').first()).toContainText('Actualizada')
  await avatar.click()
  await expect(
    page.locator('.acct-menu').getByRole('link', { name: 'Guías guardadas Hay cambios' }),
  ).toBeVisible()

  // Abrirla: la nota con la fecha del cambio, y el aviso se apaga.
  await page.goto(guidePath)
  const note = page.getByRole('note').filter({ hasText: 'Torre actualizó esta guía' })
  await expect(note).toContainText(
    'Torre actualizó esta guía el 15 de noviembre de 2026, después de tu última visita.',
  )
  await expect(page.locator('.acct-dot')).toHaveCount(0)
  await expect(note).toBeVisible()

  await page.goto('/guardadas')
  await expect(page.locator('.mb-line', { hasText: seedGuide.title })).toBeVisible()
  await expect(page.locator('.sv-tag--upd')).toHaveCount(0)
  await expect(page.locator('.acct-dot')).toHaveCount(0)
  await context.close()
})

test('gratis: «Guardar» abre el candado y /guardadas enseña el candado', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(guidePath)
  await saveButton(page).click()
  await expect(page.getByRole('dialog', { name: 'Guardar es de Premium' })).toContainText(
    'Guardar guías para leerlas sin conexión es de Premium.',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Guardar es de Premium' })).toBeHidden()

  await page.goto('/guardadas')
  await expect(page.getByRole('link', { name: 'Ver Premium' })).toBeVisible()
  await expect(page.getByRole('switch')).toHaveCount(0)
  expect(await cachedUrls(page)).toEqual([])
  await context.close()
})

test('Premium: la fila de botones de la guía, en orden y sin empujar lo de abajo', async ({
  playwright,
  browser,
}) => {
  const { page, email } = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  await grantPremium(email)
  // La primera visita deja las pistas de la cuenta; la segunda es la de siempre.
  await page.goto(guidePath)
  await expect(saveButton(page)).toBeVisible()

  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/me', async (route) => {
    await held
    await route.continue()
  })
  await page.goto(guidePath)
  const facts = page.locator('.qhead__facts')
  const before = (await facts.boundingBox())!.y
  release()

  const buttons = page.locator('.qhead__acts button')
  await expect(buttons).toHaveText([
    /^Encima del juego/,
    'Guardar',
    'Buscar gente',
    'Marcar como hecha',
  ])
  expect(Math.abs((await facts.boundingBox())!.y - before)).toBeLessThan(1)
  const all = await Promise.all((await buttons.all()).map(async (b) => (await b.boundingBox())!))
  const boxes = all.slice(0, 3)
  // En la misma fila: el primero, con su dibujo, es más alto, y los otros van a su media altura.
  const middle = (box: { y: number; height: number }) => box.y + box.height / 2
  for (const box of boxes) expect(Math.abs(middle(box) - middle(boxes[0]!))).toBeLessThan(4)
  // «Marcar como hecha», debajo, en su propia fila.
  expect(all[3]!.y).toBeGreaterThanOrEqual(boxes[0]!.y + boxes[0]!.height)
  expect(Math.abs(all[3]!.x - boxes[0]!.x)).toBeLessThan(1)

  // En el móvil no hay ventana encima del juego: los otros dos se reparten el ancho.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(buttons.first()).toBeHidden()
  await expect(buttons.nth(3)).toBeHidden()
  const [save, board] = await Promise.all(
    [1, 2].map(async (i) => (await buttons.nth(i).boundingBox())!),
  )
  expect(Math.abs(save!.y - board!.y)).toBeLessThan(1)
  expect(save!.x).toBeLessThan(24)
  expect(board!.x + board!.width).toBeGreaterThan(390 - 24)
  expect(save!.height).toBeGreaterThanOrEqual(44)
})
