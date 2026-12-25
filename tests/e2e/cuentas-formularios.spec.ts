import { expect, test, type Page } from '@playwright/test'

import { ORIGIN, freshEmail, newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedChecklists } from './seed/checklists.ts'

// Los formularios de la cuenta que salen del servidor (DESIGN.md, «Forms that JavaScript sends»),
// con la página a medio cargar: no se envían, la dirección no cambia y lo escrito no se pierde.

/** Abre `path` sin que lleguen los scripts, y devuelve cómo dejarlos pasar. */
async function openHeld(page: Page, path: string) {
  let release = () => {}
  const gate = new Promise<void>((done) => (release = done))
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await gate
    await route.continue()
  })
  const loads: string[] = []
  page.on('request', (request) => {
    if (request.isNavigationRequest()) loads.push(`${request.method()} ${request.url()}`)
  })
  await page.goto(path, { waitUntil: 'commit' })
  await expect(page.locator('main form').first()).toBeAttached()
  return { release, loads }
}

/** Ningún formulario que envía JavaScript se deja enviar todavía, y se ve como siempre. */
async function expectWaiting(page: Page) {
  const forms = await page.locator('main form:not([action])').evaluateAll((all) =>
    (all as HTMLFormElement[]).map((form) => ({
      method: form.method,
      buttons: [...form.querySelectorAll<HTMLButtonElement>('button[type="submit"]')].map(
        (button) => ({ disabled: button.disabled, opacity: getComputedStyle(button).opacity }),
      ),
    })),
  )
  expect(forms.length).toBeGreaterThan(0)
  for (const { method, buttons } of forms) {
    expect(method).toBe('post')
    for (const button of buttons) expect(button).toEqual({ disabled: true, opacity: '1' })
  }
}

/** Pulsa el botón y la tecla Enter en cada campo; la página ni se mueve ni pide otra. */
async function trySending(page: Page, loads: string[]) {
  const address = page.url()
  // Chromium pide dos veces la primera página él solo (la repite con el tema del sistema).
  const before = loads.length
  const form = page.locator('main form:not([action])').first()
  await form.locator('button[type="submit"]').click({ force: true })
  for (const field of await form.locator('input:visible').all()) await field.press('Enter')
  // Un envío del navegador sale en el momento: con esto le da tiempo a verse.
  await page.waitForTimeout(500)
  expect(page.url()).toBe(address)
  expect(loads.slice(before)).toEqual([])
}

for (const { path, fields } of [
  { path: '/entrar?next=%2Ftablero', fields: ['Correo', 'Contraseña'] },
  { path: '/entrar/registro', fields: ['Correo', 'Contraseña'] },
  { path: '/entrar/restablecer', fields: ['Correo'] },
  { path: '/entrar/nueva-clave?token=no-sirve', fields: ['Contraseña nueva', 'Repítela'] },
]) {
  test(`${path}: a medio cargar no se envía, y guarda lo escrito`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: ORIGIN })
    const page = await context.newPage()
    const { release, loads } = await openHeld(page, path)
    const typed = freshEmail()
    // Al cargar, Turnstile añade al formulario un campo oculto: no es de los que se escriben.
    const boxes = page.locator('main form input:not([type="checkbox"], [type="hidden"])')
    await expect(boxes).toHaveCount(fields.length)
    for (const box of await boxes.all()) await box.fill(typed)
    await expectWaiting(page)
    await trySending(page, loads)

    release()
    await expect(page.locator('main form button[type="submit"]')).toBeEnabled()
    for (const box of await boxes.all()) await expect(box).toHaveValue(typed)
    await context.close()
  })
}

test('entrar funciona con lo que se rellenó antes de cargar', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: ORIGIN })
  const page = await context.newPage()
  const { release } = await openHeld(page, '/entrar')
  const email = freshEmail()
  await page.locator('#entrar-email').fill(email)
  await page.locator('#entrar-password').fill('una-clave-que-no-es')
  release()
  const [request] = await Promise.all([
    page.waitForRequest('**/api/auth/sign-in/email'),
    page.locator('main form button[type="submit"]').click(),
  ])
  expect(request.postDataJSON()).toMatchObject({ email, password: 'una-clave-que-no-es' })
  await expect(page.locator('main form [role="alert"]')).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  await context.close()
})

test('en el registro, la casilla marcada antes de cargar cuenta como marcada', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: ORIGIN })
  const page = await context.newPage()
  const { release } = await openHeld(page, '/entrar/registro')
  const email = freshEmail()
  await page.getByLabel('Correo').fill(email)
  await page.locator('main form input[name="password"]').fill('una-clave-larga-de-prueba')
  await page.locator('main form input[name="acceptTerms"]').check({ force: true })
  release()
  const [request] = await Promise.all([
    page.waitForRequest('**/api/auth/sign-up/email'),
    page.locator('main form button[type="submit"]').click(),
  ])
  expect(request.postDataJSON()).toMatchObject({ email, acceptTerms: true })
  await context.close()
})

test('en Perfil, el nombre escrito antes de cargar es el que se guarda', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  const { release, loads } = await openHeld(page, '/cuenta/perfil')
  await page.getByLabel('Nombre visible').fill('Mariana')
  await expectWaiting(page)
  await trySending(page, loads)
  release()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Nombre guardado.' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Nombre visible')).toHaveValue('Mariana')
  await context.close()
})

test('en la bienvenida, el personaje elegido antes de cargar es el que se crea', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: null,
    serviceWorkers: 'block',
  })
  const { release, loads } = await openHeld(page, '/cuenta/bienvenida')
  const form = page.locator('.mb-char-form')
  await form.locator('input[id$="-name"]').fill('Kiwi')
  await form.locator('select').selectOption('Draconiros')
  await form.getByRole('radio', { name: 'Mujer' }).check({ force: true })
  await form.locator('input[name$="-breed"][value="9"]').check({ force: true })
  await expectWaiting(page)
  await trySending(page, loads)
  release()
  const [request] = await Promise.all([
    page.waitForRequest((one) => one.url().endsWith('/api/personajes') && one.method() === 'POST'),
    form.locator('button[type="submit"]').click(),
  ])
  expect(request.postDataJSON()).toEqual({
    name: 'Kiwi',
    server: 'Draconiros',
    gender: 'f',
    breedId: 9,
  })
  await context.close()
})

test('en la invitación a un grupo entra el personaje marcado antes de cargar', async ({
  playwright,
  browser,
}) => {
  const lin = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  await grantPremium(lin.email)
  await lin.page.goto(`/${seedChecklists.nebuloso.slug}`)
  await lin.page.locator('[data-gr-btn]').click()
  const panel = lin.page.locator('.gr-panel')
  await panel.getByRole('button', { name: 'Crear el grupo' }).click()
  const invite = new URL(await panel.locator('[data-gr-url]').inputValue()).pathname
  await lin.context.close()

  const kiwi = await signedInBrowser(playwright, browser, {
    character: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
    serviceWorkers: 'block',
  })
  await grantPremium(kiwi.email)
  const api = await newClient(playwright, { cookie: kiwi.cookie })
  const second = { name: 'Moka', server: 'Draconiros', gender: 'f', breedId: 8 }
  expect((await api.post('/api/personajes', { data: second })).status()).toBe(201)
  await api.dispose()

  const { release, loads } = await openHeld(kiwi.page, invite)
  const other = kiwi.page.locator('.gp-join input[type="radio"]:not(:checked)')
  await expect(other).toHaveCount(1)
  const picked = await other.inputValue()
  await other.check({ force: true })
  await expectWaiting(kiwi.page)
  await trySending(kiwi.page, loads)
  release()
  const [request] = await Promise.all([
    kiwi.page.waitForRequest(/\/api\/grupos\/invitacion\//),
    kiwi.page.locator('.gp-join button[type="submit"]').click(),
  ])
  expect(request.postDataJSON()).toEqual({ profile: picked })
  await kiwi.context.close()
})

test('la página ni lee ni repite lo que le llega por un envío directo', async ({ playwright }) => {
  const client = await newClient(playwright)
  const secret = `no-debe-salir-${Date.now()}`
  for (const path of ['/entrar', '/entrar/registro', '/cuenta/perfil']) {
    for (const body of [
      { form: { email: 'a@b.test', password: secret } },
      { multipart: { email: 'a@b.test', password: secret } },
    ]) {
      const back = await client.post(path, { ...body, maxRedirects: 0 })
      expect(back.status(), path).toBe(303)
      expect(new URL(back.headers()['location']!, ORIGIN).pathname).toBe(path)
      expect(await back.text()).not.toContain(secret)
    }
  }
  const old = await client.get(`/entrar?next=%2Fcuenta&password=${secret}`, { maxRedirects: 0 })
  expect(old.status()).toBe(307)
  expect(old.headers()['location']).toMatch(/\/entrar\?next=%2Fcuenta$/)
  await client.dispose()
})
