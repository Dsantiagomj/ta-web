import { expect, test, type APIResponse, type BrowserContext, type Page } from '@playwright/test'

import {
  ORIGIN,
  freshEmail,
  freshIp,
  GOOD_PASSWORD,
  memberCookies,
  newClient,
  registerVerified,
  signIn,
} from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { hydrated } from './fixtures/hydrated'
import { seedChecklists } from './seed/checklists'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide } from './seed/guides'

// La sesión en el navegador (SA-12, SA-38, SA-41): cada página pregunta a /api/me como mucho una
// vez, y ninguna a quien nunca entró. El indicio (`ta-member`, src/lib/site/session-hint.ts) lo
// pone y lo quita el servidor; aquí se prueba el recorrido entero, incluidos los navegadores que
// ya tenían la sesión abierta cuando llegó el indicio.

const PAGES = [
  '/',
  `/${seedGuide.slug}`,
  `/${seedChecklists.nebuloso.slug}`,
  `/${seedDofus.dofawa.slug}`,
  '/metalogros',
]

const accountButton = (page: Page) => page.getByRole('button', { name: /^Tu cuenta: / })
const enter = (page: Page) => page.locator('header a.acct-in')

/** Carga la página, espera a que la cabecera haya hecho lo suyo y cuenta lo que pidió. */
async function visit(page: Page, path: string): Promise<number> {
  let asked = 0
  const count = (request: { url(): string }) => {
    if (new URL(request.url()).pathname === '/api/me') asked += 1
  }
  page.on('request', count)
  await page.goto(path)
  await hydrated(page)
  await page.waitForLoadState('networkidle')
  page.off('request', count)
  return asked
}

/** Lo que la respuesta le hace al indicio. */
const hintLines = (response: APIResponse) =>
  response
    .headersArray()
    .filter(({ name, value }) => /^set-cookie$/i.test(name) && value.startsWith('ta-member='))
    .map(({ value }) => value)

const cookieOf = async (context: BrowserContext, name: string) =>
  (await context.cookies()).find((cookie) => cookie.name === name)?.value

test('quien nunca entró no pregunta a /api/me en ninguna página, y ve «Entrar»', async ({
  page,
  context,
}) => {
  for (const path of PAGES) {
    expect(await visit(page, path), path).toBe(0)
    await expect(enter(page), path).toBeVisible()
  }
  expect(await cookieOf(context, 'ta-member')).toBeUndefined()
})

test('un miembro pregunta una sola vez por página y ve su cuenta', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  for (const path of [...PAGES, '/cuenta']) {
    expect(await visit(page, path), path).toBe(1)
    await expect(accountButton(page), path).toBeVisible()
  }
  await context.close()
})

test('transición: un Premium que ya estaba dentro sigue dentro, y su primera página pone el indicio', async ({
  playwright,
  browser,
}) => {
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  // Lo que tiene un navegador de antes del indicio: la sesión y el último método de entrada.
  await context.clearCookies()
  const [session] = memberCookies(cookie)
  await context.addCookies([session!, { name: 'ta-last-method', value: 'email', url: ORIGIN }])

  expect(await visit(page, `/${seedGuide.slug}`)).toBe(1)
  await expect(accountButton(page)).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-premium', '')
  expect(await cookieOf(context, 'ta-member')).toBe('1')

  // Desde ahí el indicio basta por sí solo.
  await context.clearCookies({ name: 'ta-last-method' })
  await context.clearCookies({ name: 'ta-premium' })
  expect(await visit(page, '/metalogros')).toBe(1)
  await expect(accountButton(page)).toBeVisible()
  await context.close()
})

test('si el indicio se pierde con la sesión viva, /cuenta lo repone', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await context.clearCookies({ name: 'ta-member' })
  // «Entrar» lleva a quien tiene sesión a /cuenta.
  await page.goto('/entrar')
  await expect(page).toHaveURL(/\/cuenta$/)
  await expect(accountButton(page)).toBeVisible()
  await expect.poll(() => cookieOf(context, 'ta-member')).toBe('1')
  expect(await visit(page, '/')).toBe(1)
  await expect(accountButton(page)).toBeVisible()
  await context.close()
})

test('una sesión que ya no vale se descubre en una pregunta y se deja de preguntar', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  // La sesión se cierra por fuera: en este navegador quedan su cookie y el indicio.
  const owner = await newClient(playwright, { cookie })
  expect((await owner.post('/api/auth/sign-out', { data: {} })).status()).toBe(200)
  await owner.dispose()

  expect(await visit(page, '/')).toBe(1)
  await expect(enter(page)).toBeVisible()
  await expect(accountButton(page)).toHaveCount(0)
  expect(await cookieOf(context, 'ta-member')).toBeUndefined()
  expect(await visit(page, `/${seedGuide.slug}`)).toBe(0)
  await context.close()
})

test('el indicio sin sesión (escrito a mano) no abre nada: el servidor contesta y lo quita', async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: 'ta-member', value: '1', url: ORIGIN }])
  expect(await visit(page, '/')).toBe(1)
  await expect(enter(page)).toBeVisible()
  expect(await cookieOf(context, 'ta-member')).toBeUndefined()

  await context.addCookies([{ name: 'ta-member', value: '1', url: ORIGIN }])
  expect((await page.request.get('/api/progress')).status()).toBe(401)
  await page.goto('/cuenta')
  await expect(page).toHaveURL(/\/entrar\?next=/)
})

test('entrar pone el indicio y «Cerrar sesión» lo quita; quien salió pregunta una vez más, no en cada página', async ({
  playwright,
  browser,
}) => {
  const client = await newClient(playwright)
  const email = await registerVerified(client, freshEmail())
  const entered = await signIn(client, email)
  expect(hintLines(entered)).toEqual(['ta-member=1; Path=/; Max-Age=31536000; SameSite=Lax'])
  const out = await client.post('/api/auth/sign-out', { data: {} })
  expect(hintLines(out)).toEqual(['ta-member=; Path=/; Max-Age=0; SameSite=Lax'])
  await client.dispose()

  const context = await browser.newContext({
    baseURL: ORIGIN,
    extraHTTPHeaders: { 'x-real-ip': freshIp() },
  })
  const page = await context.newPage()
  await page.goto('/entrar')
  await page.getByLabel('Correo', { exact: true }).fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(GOOD_PASSWORD)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).toHaveURL(/\/cuenta/)
  expect(await cookieOf(context, 'ta-member')).toBe('1')

  await visit(page, '/')
  await accountButton(page).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(enter(page)).toBeVisible()
  // `ta-last-method` sigue ahí (es para /entrar): se preguntó una vez y queda apuntado.
  await expect.poll(() => cookieOf(context, 'ta-member')).toBe('0')
  for (const path of PAGES) expect(await visit(page, path), path).toBe(0)
  await context.close()
})
