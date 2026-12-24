import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { memberCookies, newClient, signIn } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedChecklists } from './seed/checklists'

// El almacenamiento del navegador lleno DE VERDAD, no un `setItem` falso: al cerrar sesión, importar
// y cambiar de personaje no se pierde ninguna marca, y si algo no cabe el aviso lo dice.
const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const MANY = 300

/** Llena el almacenamiento hasta dejar `room` caracteres libres. */
const fill = (page: Page, room: number) =>
  page.evaluate((free) => {
    localStorage.removeItem('relleno')
    let low = 0
    let high = 12_000_000
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      try {
        localStorage.setItem('relleno', 'x'.repeat(middle))
        low = middle
      } catch {
        high = middle - 1
      }
    }
    localStorage.setItem('relleno', 'x'.repeat(low - free))
  }, room)
const empty = (page: Page) => page.evaluate(() => localStorage.removeItem('relleno'))

type Stored = Partial<Record<'quests' | 'steps', Record<string, unknown>>>
const local = (page: Page) =>
  page.evaluate(() => ({
    progress: JSON.parse(localStorage.getItem('ta-web:progress') ?? 'null'),
    queue: localStorage.getItem('ta-web:progress-queue'),
    state: JSON.parse(localStorage.getItem('ta-web:progress-sync') ?? 'null'),
  })) as Promise<{
    progress: Stored | null
    queue: string | null
    state: { profile?: string } | null
  }>
/** Las misiones y los pasos marcados, como `clase:clave`. */
const marks = (progress: Stored | null) => [
  ...Object.keys(progress?.quests ?? {}).map((key) => `quest:${key}`),
  ...Object.keys(progress?.steps ?? {}).map((key) => `step:${key}`),
]

async function onServer(client: APIRequestContext, profile?: string) {
  const response = await client.get(`/api/progress${profile ? `?profile=${profile}` : ''}`)
  const { entries } = (await response.json()) as {
    entries: { kind: string; key: string; removed?: boolean }[]
  }
  return entries.filter((e) => !e.removed).map((e) => `${e.kind}:${e.key}`)
}

const step = (page: Page, n: number) => page.getByRole('checkbox', { name: `Paso ${n} hecho` })
const synced = async (page: Page) => {
  await expect
    .poll(async () => (await local(page)).state?.profile ?? '', { timeout: 15_000 })
    .not.toBe('')
  await page.waitForLoadState('networkidle')
}
const clickSignOut = async (page: Page) => {
  const out = page.getByRole('button', { name: 'Cerrar sesión' })
  if (!(await out.isVisible())) await page.locator('.acct-btn').click()
  await out.click()
}
const signedOut = (page: Page) =>
  expect(page.locator('header a.acct-in')).toBeVisible({ timeout: 25_000 })

/** Progreso de invitado: lo que alguien marcó antes de iniciar sesión. */
const guestProgress = (page: Page) =>
  page.evaluate((many) => {
    const quests = Object.fromEntries(
      Array.from({ length: many }, (_, i) => [5000 + i, { o: 'done', at: 1_700_000_000_000 + i }]),
    )
    localStorage.setItem('ta-web:progress', JSON.stringify({ v: 1, quests }))
  }, MANY)

test('importar sin sitio dice que falta espacio, no borra nada y deja reintentar', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  const client = await newClient(playwright, { cookie })
  await context.clearCookies()
  await page.goto('/')
  await guestProgress(page)
  const { progress } = await local(page)
  await fill(page, 0)
  await context.addCookies(memberCookies(cookie))
  await page.goto('/guias-dofus')

  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Importar lo seleccionado' }).click()
  await expect(
    dialog.getByRole('heading', { name: 'No queda espacio en este navegador' }),
  ).toBeVisible({ timeout: 30_000 })
  expect((await local(page)).progress).toEqual(progress)

  await empty(page)
  await dialog.getByRole('button', { name: 'Intentarlo otra vez' }).click()
  await expect(dialog.getByRole('heading', { name: /^Listo/ })).toBeVisible({ timeout: 30_000 })
  expect(await onServer(client)).toEqual(expect.arrayContaining(marks(progress)))
  await client.dispose()
  await context.close()
})

test('«Importarlo y salir» sin sitio lo lleva todo a la cuenta', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie, email } = await signedInBrowser(playwright, browser)
  // Otra sesión: la del navegador se cierra.
  const other = await newClient(playwright)
  await signIn(other, email)
  await context.clearCookies()
  await page.goto('/')
  await guestProgress(page)
  await context.addCookies(memberCookies(cookie))
  await page.goto(CHECKLIST)
  await page.getByRole('dialog').getByRole('button', { name: 'No importar' }).click()
  await synced(page)
  const { progress } = await local(page)
  await fill(page, 0)

  await clickSignOut(page)
  await page.getByRole('button', { name: 'Importarlo y salir' }).click()
  await signedOut(page)
  expect(await onServer(other)).toEqual(expect.arrayContaining(marks(progress)))
  await other.dispose()
  await context.close()
})

test('una marca que no cupo llega a la cuenta aunque la página se cierre enseguida', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  const client = await newClient(playwright, { cookie })
  await page.goto(CHECKLIST)
  await synced(page)
  const before = await onServer(client)
  await fill(page, 0)
  await step(page, 1).click()
  await expect(step(page, 1)).toBeChecked()
  const { progress, queue } = await local(page)
  expect([marks(progress), queue]).toEqual([[], null])

  // `runBeforeUnload`: cerrar como quien lee, con los avisos de cierre de la página.
  await page.close({ runBeforeUnload: true })
  await expect.poll(async () => (await onServer(client)).length).toBeGreaterThan(before.length)
  await client.dispose()
  await context.close()
})

for (const act of ['cierra sesión', 'cambia de personaje'] as const) {
  test(`dos pestañas: lo que no cupo en la cola de una no se pierde si la otra ${act}`, async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie, email } = await signedInBrowser(playwright, browser, {
      serviceWorkers: 'block',
    })
    await grantPremium(email)
    const other = await newClient(playwright)
    await signIn(other, email)
    const owner = await newClient(playwright, { cookie })
    const made = await owner.post('/api/personajes', {
      data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
    })
    expect(made.status()).toBe(201)
    await page.goto(CHECKLIST)
    await synced(page)
    const lin = (await local(page)).state!.profile
    const second = await context.newPage()
    await second.goto(CHECKLIST)
    await synced(second)

    // La primera no puede enviar, y le queda sitio para el progreso pero no para la cola.
    await page.route(
      (url) => url.pathname === '/api/progress',
      (route) => route.abort(),
    )
    await fill(page, 504)
    await step(page, 1).click()
    const first = await local(page)
    expect(marks(first.progress)).not.toEqual([])
    expect(first.queue).toBeNull()

    await empty(second)
    await step(second, 2).click()
    if (act === 'cierra sesión') {
      await clickSignOut(second)
      await signedOut(second)
    } else {
      await second.locator('.ck-chip').click()
      await second.getByRole('radio', { name: /Kiwi/ }).click()
      await expect(second.locator('.toast[data-visible]')).toContainText('Ahora ves')
    }
    expect(await onServer(other, lin)).toEqual(expect.arrayContaining(marks(first.progress)))
    await other.dispose()
    await owner.dispose()
    await context.close()
  })
}
