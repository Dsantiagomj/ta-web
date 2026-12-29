import { expect, type Page, test } from '@playwright/test'

import { expectImageLoaded } from './images'
import { expectSecurityHeaders } from './security-headers'

// El interruptor de modo vive en «Apariencia» (el engranaje de la cabecera): se abre antes.
async function openAppearance(page: Page) {
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
  await page.getByRole('button', { name: /^Apariencia: / }).click()
  const popover = page.getByRole('dialog', { name: 'Apariencia' })
  await expect(popover).toBeVisible()
  // Entra con una transición (escala y opacidad): se mide cuando ha llegado.
  await popover.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
}

test.describe('portada', () => {
  test('pinta el título en Amakna oscuro por defecto @smoke', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: 'Torrente Arcano' })).toBeVisible()
    const html = page.locator('html')
    await expect(html).toHaveAttribute('lang', 'es')
    await expect(html).toHaveAttribute('data-theme', 'amakna')
    await expect(html).toHaveAttribute('data-mode', 'dark')
  })

  test('el interruptor cambia a modo claro y el modo sobrevive a la recarga', async ({ page }) => {
    await page.goto('/')
    await openAppearance(page)
    const html = page.locator('html')
    const toggle = page.getByRole('switch', { name: 'Modo claro' })
    const background = () =>
      page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)

    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    const darkBackground = await background()

    await toggle.click()

    await expect(html).toHaveAttribute('data-mode', 'light')
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(await background()).not.toBe(darkBackground)

    await page.reload()

    await expect(html).toHaveAttribute('data-mode', 'light')
    await openAppearance(page)
    await expect(page.getByRole('switch', { name: 'Modo claro' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  test('el interruptor es el medallón de huevos: Ébano en oscuro, Marfil en claro', async ({
    page,
  }) => {
    await page.goto('/')
    await openAppearance(page)
    const toggle = page.getByRole('switch', { name: 'Modo claro' })
    const eggs = toggle.locator('img')

    await expect(eggs).toHaveCount(2)
    // Arte real del juego, cargado, con tamaño explícito para no mover el contenido.
    // Cada huevo es un <picture> con AVIF y WebP a 1x y 2x, y el PNG de respaldo.
    for (const picture of await toggle.locator('picture').all()) {
      await expect(picture.locator('source[type="image/avif"]')).toHaveAttribute(
        'srcset',
        /\.avif 1x, .*\.avif 2x/,
      )
      await expect(picture.locator('source[type="image/webp"]')).toHaveAttribute(
        'srcset',
        /\.webp 1x, .*\.webp 2x/,
      )
    }
    for (const egg of await eggs.all()) {
      await expectImageLoaded(egg)
      expect(await egg.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/\.avif$/)
      await expect(egg).toHaveAttribute('width', '28')
      await expect(egg).toHaveAttribute('height', '28')
    }
    await expect(toggle).toHaveAttribute('title', /Dofus Ébano/)

    const box = await toggle.boundingBox()
    await toggle.click()
    await expect(toggle).toHaveAttribute('title', /Dofus Marfil/)
    expect(await toggle.boundingBox()).toEqual(box)
  })

  test('el medallón tiene un estado hover con el ratón', async ({ page }) => {
    await page.goto('/')
    await openAppearance(page)
    const toggle = page.getByRole('switch', { name: 'Modo claro' })
    const track = toggle.locator('[data-part="track"]')
    const border = () => track.evaluate((el) => getComputedStyle(el).borderColor)
    const accent = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--color-accent)'
      document.body.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })

    expect(await border()).not.toBe(accent)
    await toggle.hover()
    await expect.poll(border).toBe(accent)
  })

  test('el script del head recupera el modo de localStorage si falta la cookie', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    const stored = await page.evaluate(() => {
      try {
        localStorage.setItem('ta-mode', 'light')
        return true
      } catch {
        return false
      }
    })
    expect(stored, 'localStorage no está disponible en el navegador de pruebas').toBe(true)
    await context.clearCookies()

    await page.reload()

    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
  })
})

// Con la base de E2E, que ya tiene el usuario del panel de las guías sembradas
// (tests/e2e/seed/guides.ts), así que el panel pide iniciar sesión. No es smoke: no
// envía nada a un entorno desplegado, pero depende de esa base.
test('el panel de Payload hidrata el formulario de inicio de sesión sin errores', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/admin/login')
  await expect(page.locator('input[name="email"]')).toBeVisible()

  // La validación del formulario vacío corre en el cliente: solo aparece si React hidrató el
  // panel. Se espera a que lo haga: un clic anterior no lo oye nadie y no vuelve a salir.
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('form')!).some((key) => key.startsWith('__reactProps')),
  )
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()

  await expect(page.getByText('Por favor, introduce un correo electrónico válido.')).toBeVisible()
  await expect(page.getByText('Este campo es obligatorio.')).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/login$/)
  expect(errors).toEqual([])
})

// Solo lectura: los smoke tests corren también contra entornos desplegados.
test('la comprobación de vida responde ok en /api/health, sin hablar de la base @smoke', async ({
  request,
}) => {
  const response = await request.get('/api/health')

  expect(response.status()).toBe(200)
  expect(response.headers()['cache-control']).toBe('no-store')
  const body = await response.json()
  expect(body).toMatchObject({ status: 'ok' })
  expect(body.commit).toEqual(expect.any(String))
  expect(body).not.toHaveProperty('db')
})

test('la comprobación de la base responde ok en /api/ready @smoke', async ({ request }) => {
  const response = await request.get('/api/ready')

  expect(response.status()).toBe(200)
  expect(response.headers()['cache-control']).toBe('no-store')
  expect(await response.json()).toMatchObject({ status: 'ok', db: 'ok' })
})

// Una auditoría externa (2026-12-07) vio las respuestas sin cabeceras de seguridad y con
// `X-Powered-By: Next.js, Payload`. Se mira la web, la API y una imagen fija; el panel está
// detrás de Cloudflare Access y se mira con el token en smoke-acceso.spec.ts.
test('las respuestas llevan las cabeceras de seguridad y no dicen qué hay detrás @smoke', async ({
  request,
}) => {
  for (const path of ['/', '/api/health', '/img/marca/logo.png']) {
    const headers = (await request.get(path)).headers()
    expectSecurityHeaders(headers, path)
    // La política que bloquea (SEC-2b) solo en los documentos; la del panel se mira con el
    // token en smoke-acceso.spec.ts.
    const policy = headers['content-security-policy']
    expect(headers['content-security-policy-report-only'], path).toBeUndefined()
    if (path === '/') {
      // Con ADS_ENABLED=1 la portada también permite `https:` para las redes de anuncios
      // (src/lib/site/csp.ts); nada más puede sumarse a script-src.
      expect(policy, path).toMatch(/script-src 'self' 'unsafe-inline'( https:)?;/)
    } else {
      expect(policy, path).toBeUndefined()
    }
  }
  // Las de seguridad se suman a la caché de public/img, no la reemplazan.
  const image = (await request.get('/img/marca/logo.png')).headers()
  expect(image['cache-control']).toBe('public, max-age=86400, stale-while-revalidate=604800')
})

// Las cabeceras de documento no viajan en cada script: cuentan en el presupuesto de JS.
test('los scripts de /_next/static solo llevan nosniff @smoke', async ({ request }) => {
  const html = await (await request.get('/')).text()
  const script = html.match(/\/_next\/static\/[^"']+\.js/)?.[0]
  expect(script).toBeDefined()

  const headers = (await request.get(script!)).headers()
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['strict-transport-security']).toBeUndefined()
  expect(headers['x-frame-options']).toBeUndefined()
  expect(headers['referrer-policy']).toBeUndefined()
  expect(headers['permissions-policy']).toBeUndefined()
  expect(headers['content-security-policy']).toBeUndefined()
  expect(headers['x-powered-by']).toBeUndefined()
  expect(headers['accept-ch']).toBeUndefined()
  expect(headers['critical-ch']).toBeUndefined()
})

// Payload pregunta el tema del sistema con `Critical-CH` en todas las rutas, y Chrome responde
// tirando la página y pidiéndola otra vez (src/lib/site/panel-theme-hints.ts).
test('una página se pide una sola vez, sin la vuelta extra de Critical-CH @smoke', async ({
  page,
}) => {
  const response = await page.goto('/')
  expect(response?.headers()['critical-ch']).toBeUndefined()
  expect(response?.request().redirectedFrom()).toBeNull()
})
