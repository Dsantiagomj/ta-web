import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { ORIGIN, freshEmail, mailCount, mailFor } from './fixtures/cuentas-api'
import { signedInMember } from './fixtures/cuentas-perfil'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { formatDefects, lintLayout } from './layout-lint'

// UX-3, Perfil (S1, S3, S4): la pestaña /cuenta/perfil de un miembro, en un navegador contra el
// servidor de producción con las cuentas encendidas. El miembro y su sesión salen de la API
// HTTP; el correo es el transporte falso (la carpeta del servidor). Sin proveedores OAuth en
// este servidor, la sección de cuentas vinculadas no sale: su lógica está en
// tests/unit/perfil-island.test.tsx y su frontera con Better Auth en
// tests/integration/member-perfil.test.ts.
test('sin sesión, manda a /entrar con la vuelta a Perfil', async ({ page }) => {
  await page.goto('/cuenta/perfil')
  await expect(page).toHaveURL(/\/entrar\?next=%2Fcuenta%2Fperfil$/)
})

test('cambiar el nombre se guarda y sigue ahí tras recargar', async ({ playwright, browser }) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta/perfil')
  const name = page.getByLabel('Nombre visible')
  await expect(name).toHaveValue('Aventurera de pruebas')
  // El aviso que aún no dice nada no deja un hueco bajo el botón: solo el relleno (1,5rem).
  const below = await page.getByRole('button', { name: 'Guardar' }).evaluate((button) => {
    const card = button.closest('section')!.getBoundingClientRect()
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return (card.bottom - button.getBoundingClientRect().bottom) / root
  })
  expect(below).toBeLessThan(1.7)

  await name.fill('Mariana la Sram')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Nombre guardado.' })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Nombre visible')).toHaveValue('Mariana la Sram')
  await context.close()
})

test('un nombre vacío se corrige en el campo, sin salir al servidor', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta/perfil')
  await page.getByLabel('Nombre visible').fill('   ')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByLabel('Nombre visible')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Escribe un nombre.')).toBeVisible()
  await context.close()
})

test('con la contraseña actual equivocada, el cambio muestra el error en su campo', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta/perfil')
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await page.getByLabel('Contraseña actual').fill('no-es-la-que-es-123')
  await page.getByLabel('Contraseña nueva').fill('una-clave-nueva-larga-9z')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()

  await expect(page.getByLabel('Contraseña actual')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('La contraseña actual no es correcta.')).toBeVisible()
  await context.close()
})

test('el cambio de correo pide primero el correo de ahora y después confirma el nuevo', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInMember(playwright, browser)
  const newEmail = freshEmail()
  await page.goto('/cuenta/perfil')
  await page.getByRole('button', { name: 'Cambiar correo' }).click()
  await page.getByLabel('Correo nuevo').fill(newEmail)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()

  await expect(
    page
      .getByRole('status')
      .filter({ hasText: `Te hemos enviado un enlace a tu correo de ahora, ${email}` }),
  ).toBeVisible()
  // El primer enlace va al correo de ahora; a la dirección nueva no sale nada todavía.
  const confirm = await mailFor(email, 'change-email-confirm')
  expect(mailCount(newEmail)).toBe(0)
  await page.reload()
  await expect(page.locator('.mb-perfil').getByText(email, { exact: true })).toBeVisible()

  // Al abrirlo sale el del correo nuevo, y solo ese cambia la cuenta.
  await page.goto(confirm.url)
  const verify = await mailFor(newEmail, 'change-email')
  await page.goto(verify.url)
  await page.goto('/cuenta/perfil')
  await expect(page.locator('.mb-perfil').getByText(newEmail, { exact: true })).toBeVisible()
  await context.close()
})

test('la pestaña Perfil pasa axe (WCAG 2.2 AA) con y sin formularios abiertos', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta/perfil')
  await expect(page.getByRole('heading', { name: 'Acceso' })).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar correo' }).click()
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByText('Escribe tu contraseña actual.')).toBeVisible()
  // El error y el formulario entran con opacidad: axe mediría el color a medio camino.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
      .every((animation) => animation.playState !== 'running'),
  )
  // Desplazada, la cabecera fija taparía medio botón y axe lo daría por pequeño.
  await page.evaluate(() => window.scrollTo(0, 0))

  const results = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
  ).toEqual([])
  await context.close()
})

// Un PNG de 1×1 de verdad: el servidor lo decodifica con sharp antes de guardarlo.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)
const HEAD = '/img/game/cabezas/sram-mujer.webp'

test('la imagen de la cuenta: la cabeza del personaje, subir una propia y volver (S6)', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/cuenta/perfil')
  const card = page.locator('.mb-id')
  const header = page.getByRole('button', { name: /^Tu cuenta:/ })
  await expect(card.locator('img')).toHaveAttribute('src', HEAD)
  await expect(card).toContainText(/Miembro desde \p{L}+ de \d{4}/u)
  await expect(header.locator('img')).toHaveAttribute('src', HEAD)

  await card
    .locator('input[type="file"]')
    .setInputFiles({ name: 'yo.png', mimeType: 'image/png', buffer: PNG })
  await expect(card.getByRole('status')).toHaveText('Imagen guardada.')
  await expect(card.locator('img')).toHaveAttribute('src', /^\/api\/cuenta\/avatar\?v=/)
  await expect(header.locator('img')).toHaveAttribute('src', /^\/api\/cuenta\/avatar\?v=/)
  const served = await page.request.get((await card.locator('img').getAttribute('src'))!)
  expect(served.headers()['content-type']).toBe('image/webp')

  await page.reload()
  await page.getByRole('button', { name: 'Volver a mi personaje' }).click()
  await expect(card.locator('img')).toHaveAttribute('src', HEAD)
  await expect(header.locator('img')).toHaveAttribute('src', HEAD)
  await context.close()
})

test('un archivo que no es imagen se rechaza sin salir al servidor', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/cuenta/perfil')
  const card = page.locator('.mb-id')
  await card
    .locator('input[type="file"]')
    .setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') })
  await expect(card.getByRole('status')).toHaveText('Ese archivo no es una imagen PNG, JPG o WebP.')
  await expect(card.locator('img')).toHaveAttribute('src', HEAD)
  await context.close()
})

test('Apariencia: un miembro gratis con la pista de Premium falsa vuelve a Amakna y la pierde (ENT-4)', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await context.addCookies([
    { name: 'ta-theme', value: 'ocre', url: ORIGIN },
    { name: 'ta-premium', value: '1', url: ORIGIN },
  ])
  await page.goto('/')
  const html = page.locator('html')
  // /api/me dice que no es Premium: la cabecera quita la pista y el tema de Premium.
  await expect(html).toHaveAttribute('data-theme', 'amakna')
  await expect(html).not.toHaveAttribute('data-premium', '')
  const cookies = await context.cookies()
  expect(cookies.find((cookie) => cookie.name === 'ta-premium')).toBeUndefined()
  // La elección se queda guardada, por si vuelve a ser Premium.
  expect(cookies.find((cookie) => cookie.name === 'ta-theme')?.value).toBe('ocre')
  await context.close()
})

test('Apariencia: el modo y el tema se aplican, se guardan y Sistema sigue al dispositivo (S7)', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/cuenta/perfil')
  const html = page.locator('html')
  const card = page.getByRole('region', { name: 'Apariencia' })

  await card.getByText('Claro', { exact: true }).click()
  await expect(html).toHaveAttribute('data-mode', 'light')
  await card.getByText('Arcano', { exact: true }).click()
  await expect(html).toHaveAttribute('data-theme', 'arcano')
  await page.reload()
  await expect(html).toHaveAttribute('data-mode', 'light')
  await expect(html).toHaveAttribute('data-theme', 'arcano')
  await expect(card.getByRole('radio', { name: 'Claro' })).toBeChecked()
  await expect(card.getByRole('radio', { name: 'Torrente Arcano' })).toBeChecked()
  // Sin Premium, sus temas se ven con el candado y no se pueden escoger (ENT-4).
  await expect(card.getByRole('radio', { name: 'Ocre' })).toBeDisabled()
  await expect(card.getByText('Estos temas son de Premium.')).toBeVisible()

  await card.getByText('Sistema', { exact: true }).click()
  await expect(html).toHaveAttribute('data-mode-pref', 'system')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html).toHaveAttribute('data-mode', 'dark')
  await expect(card.getByRole('radio', { name: 'Sistema' })).toBeChecked()
  await context.close()
})

test('a 390 px las filas de acceso dejan el correo y la ayuda enteros (UX-09)', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/cuenta/perfil')
  await expect(page.getByRole('button', { name: 'Cambiar contraseña' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)

  // El correo y la ayuda de la contraseña ocupan el ancho de la fila; los botones van debajo.
  for (const text of [/@/, /cerramos tus sesiones/]) {
    const line = page.locator('.mb-line').filter({ hasText: text })
    const box = await line.evaluate((row) => {
      const main = row.querySelector('.mb-line__main')!.getBoundingClientRect()
      const side = row.querySelector('.mb-line__side')!.getBoundingClientRect()
      return {
        share: main.width / row.getBoundingClientRect().width,
        below: side.top >= main.bottom,
      }
    })
    expect(box.share, `${text}: el texto tiene casi toda la fila`).toBeGreaterThan(0.7)
    expect(box.below, `${text}: los botones van debajo del texto`).toBe(true)
  }
  const defects = await lintLayout(page, '.mb-lines')
  expect(defects, formatDefects(defects)).toEqual([])
  await context.close()
})

test('a 390 px las pestañas de la cuenta avisan de que hay más y enseñan la activa (UX-11)', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.setViewportSize({ width: 390, height: 844 })
  const tabs = page.getByRole('navigation', { name: 'Secciones de tu cuenta' })

  // En Perfil, «Privacidad» queda fuera: el borde de la derecha se desvanece; el de la izquierda, no.
  await page.goto('/cuenta/perfil')
  await expect(tabs).toHaveAttribute('data-more', 'end')
  expect(await tabs.evaluate((el) => getComputedStyle(el).maskImage)).toContain('gradient')

  // En Privacidad, la pestaña activa se ve entera y el desvanecido pasa a la izquierda.
  await page.goto('/cuenta/privacidad')
  const active = tabs.getByRole('link', { name: 'Privacidad' })
  await expect(active).toHaveAttribute('aria-current', 'page')
  await expect(tabs).toHaveAttribute('data-more', 'start')
  const fits = await active.evaluate((el) => {
    const tab = el.getBoundingClientRect()
    const nav = el.closest('nav')!.getBoundingClientRect()
    return tab.left >= nav.left - 1 && tab.right <= nav.right + 1
  })
  expect(fits).toBe(true)
  await context.close()
})

test('un nombre visible de cuarenta caracteres ocupa tres líneas como mucho junto a la sala (UX-12)', async ({
  playwright,
  browser,
}) => {
  const name = 'Aventurera Legendaria de los Doce Dioses'
  expect(name).toHaveLength(40)
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta/perfil')
  await page.getByLabel('Nombre visible').fill(name)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Nombre guardado.' })).toBeVisible()

  for (const width of [390, 1024]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/cuenta/perfil')
    const card = page.locator('.mb-id__name')
    await expect(card).toHaveText(name)
    // Tres líneas como mucho, con el nombre entero en el title.
    const lines = await card.evaluate(
      (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
    )
    expect(Math.round(lines), `a ${width}px`).toBeLessThanOrEqual(3)
    await expect(card).toHaveAttribute('title', name)
  }
  await context.close()
})
