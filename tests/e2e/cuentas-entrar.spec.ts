import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import {
  GOOD_PASSWORD,
  ORIGIN,
  freshEmail,
  freshIp,
  mailCount,
  mailFor,
  newClient,
  signIn,
} from './fixtures/cuentas-api'
import { fillField, registerVerified, stubTurnstile } from './fixtures/cuentas-entrar'
import { farFromFooter } from './fixtures/kofi'

// UX-3 (S1, S3, S4, S11, S14): las pantallas de /entrar en un servidor de producción con las
// cuentas encendidas. El correo es el transporte falso (la carpeta de MEMBER_EMAIL_OUTBOX) y
// Turnstile va con la clave y el secreto de pruebas de Cloudflare; el script del widget lo
// sustituye `stubTurnstile`. Cada prueba usa su propia IP (X-Real-IP): los límites de uso de
// /api/auth cuentan por IP y la base se reutiliza entre ejecuciones.

test.use({ baseURL: ORIGIN })

/** Un contexto de navegador con su propia IP para el servidor, y Turnstile de mentira. */
async function newPage(
  browser: import('@playwright/test').Browser,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({
    baseURL: ORIGIN,
    extraHTTPHeaders: { 'x-real-ip': freshIp() },
  })
  const page = await context.newPage()
  await stubTurnstile(page)
  return { page, close: () => context.close() }
}

test('el Ko-fi flotante no sale: en un teléfono tapaba el formulario', async ({ browser }) => {
  const { page, close } = await newPage(browser)
  for (const viewport of [
    { width: 390, height: 640 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport)
    for (const path of ['/entrar', '/entrar/registro', '/entrar/restablecer']) {
      await page.goto(path)
      await expect(page.locator('.kofi-dock'), path).toHaveCount(1)
      await farFromFooter(page)
      await expect(page.locator('.kofi-fab'), path).toBeHidden()
    }
  }
  await close()
})

const heading = (page: Page) => page.getByRole('heading', { level: 1 })

async function signInThroughUi(page: Page, email: string, password: string, from = '/entrar') {
  await page.goto(from)
  await fillField(page, 'Correo', email)
  await fillField(page, 'Contraseña', password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

async function signUpThroughUi(
  page: Page,
  email: string,
  password = GOOD_PASSWORD,
  from = '/entrar/registro',
) {
  await page.goto(from)
  await fillField(page, 'Correo', email)
  await fillField(page, 'Contraseña', password)
  await page.getByRole('checkbox', { name: /Tengo al menos 14 años/ }).check()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
}

test.describe('crear cuenta', () => {
  test('registrarse en la pantalla, abrir el enlace del correo y quedar dentro, en la ruta que se pidió', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    const email = freshEmail()
    await signUpThroughUi(page, email, GOOD_PASSWORD, '/entrar/registro?next=/cuenta/privacidad')

    await expect(page).toHaveURL(/\/entrar\/revisa-tu-correo\?next=%2Fcuenta%2Fprivacidad$/)
    await expect(heading(page)).toHaveText('Revisa tu correo')
    await expect(heading(page)).toBeFocused()
    await expect(page.getByText(email)).toBeVisible()
    // La dirección no viaja en la URL.
    expect(page.url()).not.toContain(encodeURIComponent(email))

    // Sin abrir el enlace no hay sesión.
    expect(await (await page.request.get('/api/me')).json()).toEqual({ signedIn: false })

    const { url } = await mailFor(email, 'verification')
    expect(new URL(url).searchParams.get('callbackURL')).toBe(
      '/entrar?verificado=1&next=%2Fcuenta%2Fprivacidad',
    )
    await page.goto(url)
    // Verificado y con la sesión abierta, pero sin personaje: primero lo crea (S3) y luego
    // sigue a `next`.
    await expect(page).toHaveURL(/\/cuenta\/bienvenida\?next=%2Fcuenta%2Fprivacidad$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Crea tu personaje' })).toBeVisible()
    expect(await (await page.request.get('/api/me')).json()).toMatchObject({
      signedIn: true,
      email,
      profiles: [],
    })
    await page.getByRole('link', { name: 'Más tarde' }).click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta/privacidad')
    await close()
  })

  test('sin marcar la casilla no sale nada: el error está en la casilla y el foco va a ella', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    const email = freshEmail()
    await page.goto('/entrar/registro')
    await fillField(page, 'Correo', email)
    await fillField(page, 'Contraseña', GOOD_PASSWORD)
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    const box = page.getByRole('checkbox', { name: /Tengo al menos 14 años/ })
    await expect(box).toBeFocused()
    await expect(box).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('.mb-alert, .mb-field__error')).toHaveText(
      'Marca la casilla para crear tu cuenta.',
    )
    await expect(page).toHaveURL(/\/entrar\/registro$/)
    expect(mailCount(email)).toBe(0)
    await close()
  })

  test('el servidor también lo exige: un registro sin acceptTerms responde 400 TERMS_NOT_ACCEPTED', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = freshEmail()
    const refused = await client.post('/api/auth/sign-up/email', {
      headers: { 'x-captcha-response': 'XXXX.DUMMY.TOKEN.XXXX' },
      data: { email, password: GOOD_PASSWORD, name: 'Sin casilla' },
    })
    expect(refused.status()).toBe(400)
    expect(await refused.json()).toMatchObject({ code: 'TERMS_NOT_ACCEPTED' })
    // Better Auth manda el correo después de responder: se le da un segundo para llegar,
    // como hace cuentas-correo.spec.ts, antes de afirmar que no salió.
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    expect(mailCount(email)).toBe(0)
    await client.dispose()
  })

  test('una contraseña corta dice qué hacer; la regla pasa a cumplida al escribir 10 caracteres', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    await page.goto('/entrar/registro')
    await fillField(page, 'Correo', freshEmail())
    await fillField(page, 'Contraseña', 'corta')
    await page.getByRole('checkbox', { name: /Tengo al menos 14 años/ }).check()
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.locator('.mb-alert, .mb-field__error')).toHaveText(
      'Usa al menos 10 caracteres.',
    )
    await expect(page.getByLabel('Contraseña', { exact: true })).toBeFocused()
    await fillField(page, 'Contraseña', 'una-clave-larga-1')
    await expect(page.locator('.mb-rule--met')).toBeVisible()
    await close()
  })
})

test.describe('entrar', () => {
  test('con la clave buena vuelve a la ruta pedida; un visitante con sesión no ve /entrar', async ({
    browser,
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    await client.dispose()

    const { page, close } = await newPage(browser)
    // Venir de una página protegida no pinta ningún aviso: la entradilla dice para qué se entra.
    await page.goto('/cuenta/privacidad')
    await expect(page).toHaveURL(/\/entrar\?next=/)
    await expect(
      page.getByText('Entra para ver tu cuenta. Después sigues donde ibas.'),
    ).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    await signInThroughUi(page, email, GOOD_PASSWORD, '/entrar?next=/cuenta/privacidad')
    await expect(page.locator('.mb-alert')).toHaveCount(0)
    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta/privacidad')
    expect(await (await page.request.get('/api/me')).json()).toMatchObject({ signedIn: true })

    // Con sesión y sin personaje, /entrar pasa por /cuenta/bienvenida con el destino (S3).
    await page.goto('/entrar')
    await expect(page).toHaveURL(/\/cuenta\/bienvenida\?next=%2Fcuenta$/)
    await page.goto('/entrar/registro?next=/cuenta/privacidad')
    await expect(page).toHaveURL(/\/cuenta\/bienvenida\?next=%2Fcuenta%2Fprivacidad$/)
    await close()
  })

  test('el navegador al que el límite de dispositivos cerró la sesión lo lee en /entrar, con el candado de Premium', async ({
    browser,
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    await client.dispose()

    const { page, close } = await newPage(browser)
    await signInThroughUi(page, email, GOOD_PASSWORD)
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/entrar')
    // Dos entradas más, como otros dos dispositivos: la cuenta gratis conserva las 2 más nuevas.
    for (let i = 0; i < 2; i += 1) {
      const other = await newClient(playwright)
      expect((await signIn(other, email)).ok()).toBe(true)
      await other.dispose()
    }
    // La caché de la cookie deja vivir la sesión cerrada 5 minutos; sin ella, ya no vale.
    await page.context().clearCookies({ name: /session-data$/ })

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/entrar')
    const note = page.getByRole('status')
    await expect(note).toContainText('Cerramos tu sesión en este dispositivo')
    await expect(note).toContainText(
      'Entraste desde otro, y la cuenta gratis tiene la sesión abierta en 2 a la vez.',
    )
    await expect(note.getByRole('link', { name: 'Ver Premium' })).toHaveAttribute(
      'href',
      '/premium',
    )
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])

    // Al volver a entrar, el aviso no sale más: la cookie ya es de una sesión abierta. El botón
    // lleva «Último usado» (este navegador ya entró con el correo).
    await fillField(page, 'Correo', email)
    await fillField(page, 'Contraseña', GOOD_PASSWORD)
    await page.getByRole('button', { name: 'Entrar Último usado', exact: true }).click()
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/entrar')
    await page.context().clearCookies({ name: /session-data$/ })
    await page.goto('/entrar')
    await expect(page).not.toHaveURL(/\/entrar$/)
    await close()
  })

  test('al volver, «Entrar» lleva «Último usado» montado en su borde de arriba', async ({
    browser,
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    await client.dispose()

    const { page, close } = await newPage(browser)
    await page.goto('/entrar')
    await expect(page.locator('.mb-last')).toHaveCount(0)
    await signInThroughUi(page, email, GOOD_PASSWORD)
    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta')

    // Sin sesión, pero el mismo navegador: solo queda la cookie del último método.
    await page.context().clearCookies({ name: /session|dont-remember/ })
    await page.goto('/entrar')
    const submit = page.getByRole('button', { name: 'Entrar Último usado', exact: true })
    await expect(submit).toBeVisible()
    await expect(page.locator('.mb-last')).toHaveCount(1)
    const button = (await submit.boundingBox())!
    const tag = (await page.locator('.mb-last').boundingBox())!
    // Sobre el borde de arriba, a la derecha y dentro del ancho del botón.
    expect(tag.y).toBeLessThan(button.y)
    expect(tag.y + tag.height).toBeGreaterThan(button.y)
    expect(tag.x + tag.width).toBeLessThanOrEqual(button.x + button.width)
    expect(tag.x).toBeGreaterThan(button.x + button.width / 2)
    await close()
  })

  test('una clave mal escrita dice lo mismo que un correo que no existe, sin decir cuál falló', async ({
    browser,
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    await client.dispose()

    const { page, close } = await newPage(browser)
    await signInThroughUi(page, email, 'otra-clave-que-no-es-la-9')
    const alert = page.locator('.mb-alert, .mb-field__error')
    await expect(alert).toContainText('No hemos podido entrar.')
    const known = await alert.textContent()
    await fillField(page, 'Correo', freshEmail())
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(alert).toHaveText(known!)
    await expect.poll(() => new URL(page.url()).pathname).toBe('/entrar')
    await close()
  })

  test('sin verificar el correo sigue en «Revisa tu correo» y llega otro enlace', async ({
    browser,
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = freshEmail()
    const created = await client.post('/api/auth/sign-up/email', {
      headers: { 'x-captcha-response': 'XXXX.DUMMY.TOKEN.XXXX' },
      data: { email, password: GOOD_PASSWORD, name: 'Sin verificar', acceptTerms: true },
    })
    expect(created.status()).toBe(200)
    await mailFor(email, 'verification')
    await client.dispose()

    const { page, close } = await newPage(browser)
    await signInThroughUi(page, email, GOOD_PASSWORD)
    await expect(page).toHaveURL(/\/entrar\/revisa-tu-correo$/)
    await expect(page.getByText(email)).toBeVisible()
    // «Reenviar» espera 20 segundos entre un envío y el siguiente: empieza deshabilitado.
    const resend = page.getByRole('button', { name: /Reenviar el correo/ })
    await expect(resend).toBeDisabled()
    await expect.poll(() => mailCount(email), { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    await close()
  })

  test('Google y Discord solo se ofrecen si el servidor tiene sus claves (este no las tiene)', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    await page.goto('/entrar')
    await expect(page.getByRole('button', { name: /Continuar con/ })).toHaveCount(0)
    await expect(page.getByText('o con tu correo')).toHaveCount(0)
    await close()
  })

  test('/entrar no se indexa, no se guarda en caché y no conserva una ruta de otro sitio en sus enlaces', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    const response = await page.goto('/entrar?next=//otro.example')
    expect(response!.status()).toBe(200)
    expect(response!.headers()['cache-control']).toMatch(/no-store|private/)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    const hrefs = await page
      .locator('main a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
    expect(hrefs).toContain('/entrar/registro')
    expect(hrefs.join(' ')).not.toContain('otro.example')
    await close()
  })
})

test.describe('recuperar la contraseña', () => {
  test('pedir el enlace, abrirlo, elegir otra clave y entrar con ella; el enlace no sirve dos veces', async ({
    browser,
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    await client.dispose()

    const { page, close } = await newPage(browser)
    await page.goto('/entrar/restablecer')
    await fillField(page, 'Correo', email)
    await page.getByRole('button', { name: 'Enviar el enlace' }).click()
    await expect(heading(page)).toHaveText('Revisa tu correo')
    await expect(heading(page)).toBeFocused()
    await expect(page.getByText(`Si hay una cuenta con ${email}`)).toBeVisible()

    const { url } = await mailFor(email, 'reset')
    await page.goto(url)
    await expect(page).toHaveURL(/\/entrar\/nueva-clave\?token=/)
    await expect(heading(page)).toHaveText('Nueva contraseña')

    const fresh = 'una-clave-nueva-y-larga-8'
    await fillField(page, 'Contraseña nueva', fresh)
    await fillField(page, 'Repite la contraseña', 'no-es-la-misma-clave-1')
    await page.getByRole('button', { name: 'Guardar contraseña' }).click()
    await expect(page.locator('.mb-alert, .mb-field__error')).toContainText('no coinciden')
    await fillField(page, 'Repite la contraseña', fresh)
    await page.getByRole('button', { name: 'Guardar contraseña' }).click()
    await expect(heading(page)).toHaveText('Contraseña cambiada')
    await expect(heading(page)).toBeFocused()

    await page.locator('main').getByRole('link', { name: 'Entrar' }).click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/entrar')
    await signInThroughUi(page, email, fresh)
    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta')

    // El mismo enlace, otra vez: ya no sirve.
    const { page: again, close: closeAgain } = await newPage(browser)
    await again.goto(url)
    await expect(heading(again)).toHaveText('Este enlace ya no sirve')
    await expect(again.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeVisible()
    await closeAgain()
    await close()
  })

  test('la respuesta es la misma para una dirección que no existe y no sale ningún correo', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    const unknown = freshEmail()
    await page.goto('/entrar/restablecer')
    await fillField(page, 'Correo', unknown)
    await page.getByRole('button', { name: 'Enviar el enlace' }).click()
    await expect(page.getByText(`Si hay una cuenta con ${unknown}`)).toBeVisible()
    // Igual que arriba: el correo, si saliera, saldría después de responder.
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    expect(mailCount(unknown)).toBe(0)
    await close()
  })

  test('sin token o con ?error=INVALID_TOKEN la pantalla de la clave nueva dice que el enlace ya no sirve', async ({
    page,
  }) => {
    for (const path of ['/entrar/nueva-clave', '/entrar/nueva-clave?error=INVALID_TOKEN&token=x']) {
      await page.goto(path)
      await expect(heading(page)).toHaveText('Este enlace ya no sirve')
    }
  })
})

test.describe('accesibilidad', () => {
  const screens = [
    ['entrar', '/entrar'],
    ['entrar desde una página protegida, sin aviso', '/entrar?next=/cuenta/privacidad'],
    ['crear cuenta', '/entrar/registro'],
    ['revisa tu correo', '/entrar/revisa-tu-correo'],
    ['recuperar contraseña', '/entrar/restablecer'],
    ['contraseña nueva', '/entrar/nueva-clave?token=falso'],
    ['enlace caducado', '/entrar/nueva-clave'],
  ] as const

  for (const [name, path] of screens) {
    test(`${name} pasa axe (WCAG 2.2 AA)`, async ({ browser }) => {
      const { page, close } = await newPage(browser)
      // Axe mide el contraste con la opacidad del momento: sin movimiento, la de verdad.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(path)
      await expect(heading(page)).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
      await close()
    })
  }

  test('con errores en los campos también pasa axe', async ({ browser }) => {
    const { page, close } = await newPage(browser)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/entrar/registro')
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.locator('.mb-alert, .mb-field__error').first()).toBeVisible()
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
    await close()
  })
})

test.describe('la escena de al lado', () => {
  test('es decorativa, cambia con la pantalla y no mira mientras se escribe la contraseña', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    await page.goto('/entrar')
    const scene = page.locator('.mb-auth__scene')
    await expect(scene).toHaveAttribute('aria-hidden', 'true')
    await expect(scene.locator('a, button, input, [tabindex]')).toHaveCount(0)
    await expect(scene).toContainText('Alto ahí. ¿Quién eres?')

    await page.getByLabel('Contraseña', { exact: true }).focus()
    await expect(scene.locator('.en-scene--away')).toBeVisible()
    await page.getByRole('button', { name: /^Mostrar/ }).click()
    await expect(scene.locator('.en-scene--away')).toHaveCount(0)

    // El marco es de la layout: sigue siendo el mismo al pasar de pantalla.
    await scene.evaluate((node) => node.setAttribute('data-same', ''))
    await page.getByRole('link', { name: 'Crea una' }).click()
    await expect(heading(page)).toHaveText('Crear cuenta')
    await expect(page.locator('.mb-auth__scene[data-same]')).toBeVisible()
    await expect(scene.locator('.en-scene--temple')).toBeVisible()
    await expect(scene.locator('.en-scene--gate')).toHaveCount(0)
    await close()
  })

  test('una clave mala se nota en la escena; la buena no espera por ella', async ({
    browser,
    playwright,
  }) => {
    const email = await registerVerified(await newClient(playwright))
    const { page, close } = await newPage(browser)
    await signInThroughUi(page, email, 'esta-no-es-la-clave', '/entrar?next=/tablero')
    const scene = page.locator('.mb-auth__scene')
    await expect(scene).toContainText('Con esos datos no puedo abrirte.')

    // La página siguiente se pide en cuanto el servidor dice que sí, con la escena cruzando.
    // Playwright no lee una página que ya navega: lo apunta ella y se mira al llegar.
    await scene.evaluate((node) => {
      new MutationObserver(() => {
        if (node.querySelector('.en-arrival--on')) sessionStorage.setItem('cruza', 'sí')
      }).observe(node, { subtree: true, attributes: true, childList: true })
    })
    await page.route(`${ORIGIN}/tablero`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      await route.continue()
    })
    await fillField(page, 'Contraseña', GOOD_PASSWORD)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(`${ORIGIN}/tablero`)
    expect(await page.evaluate(() => sessionStorage.getItem('cruza'))).toBe('sí')
    await close()
  })

  test('en cualquier ancho cabe, y «Crear cuenta» se ve sin bajar en un portátil', async ({
    browser,
  }) => {
    const { page, close } = await newPage(browser)
    for (const width of [320, 390, 768, 1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      for (const path of ['/entrar', '/entrar/registro']) {
        await page.goto(path)
        await expect(page.locator('.mb-auth__scene')).toBeVisible()
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(extra, `${path} a ${width}`).toBeLessThanOrEqual(0)
      }
      if (width < 1024) continue
      await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeInViewport({ ratio: 1 })
    }
    await close()
  })
})
