import { expect, test, type Page } from '@playwright/test'

import { seedGuide } from './seed/guides.ts'

// Los temas (DESIGN.md, Themes): Amakna por defecto; Amakna y Torrente Arcano gratis, Bonta,
// Brâkmar y Ocre de Premium (ENT-4). Se eligen en «Apariencia» (el engranaje de la cabecera, que
// también lleva el interruptor de modo) y se guardan como el modo (cookie y localStorage). Un
// tema de Premium solo se pinta con la pista `ta-premium=1`, que deja /api/me: este servidor
// tiene las cuentas apagadas, así que las pruebas la ponen a mano. Nadie la borra: sin cuentas
// la cabecera no monta AccountSlot (SiteHeader), que es quien llama a applyPremium.

const url = `/${seedGuide.slug}`
// Bajo cada muestra el Arcano se ve corto; su nombre accesible es el completo.
const FREE_VISIBLE = ['Amakna', 'Arcano']
const PREMIUM_VISIBLE = ['Bonta', 'Brâkmar', 'Ocre']

async function open(page: Page) {
  await page.goto(url)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

const picker = (page: Page) => page.getByRole('button', { name: /^Apariencia: / })
const popover = (page: Page) => page.getByRole('dialog', { name: 'Apariencia' })
const menu = (page: Page) => page.getByRole('menu', { name: 'Tema' })
const premiumMenu = (page: Page) => page.getByRole('menu', { name: 'Premium' })
const swatchesOf = (page: Page) => popover(page).locator('[role="menuitemradio"] [data-theme]')
const premiumHint = (baseURL: string | undefined) => ({
  name: 'ta-premium',
  value: '1',
  url: baseURL!,
})
const modeSwitch = (page: Page) => popover(page).getByRole('switch', { name: 'Modo claro' })

// Las páginas se generan una vez y la CDN las guarda: el servidor no lee las cookies y pinta
// siempre Amakna oscuro. El script del <head> aplica la elección del visitante antes del primer
// pintado; sin JavaScript, el visitante ve el tema por defecto.
test.describe('tema sin JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('el servidor pinta Amakna oscuro, también con cookies de otro tema', async ({
    page,
    context,
    baseURL,
  }) => {
    await page.goto(url)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'amakna')
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
    await context.addCookies([
      { name: 'ta-theme', value: 'bonta', url: baseURL! },
      { name: 'ta-mode', value: 'light', url: baseURL! },
    ])
    await page.goto(url)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'amakna')
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
  })
})

test.describe('tema desde la cookie', () => {
  test('la cookie con arcano lo pinta antes del primer pintado y el selector lo dice', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: 'ta-theme', value: 'arcano', url: baseURL! }])
    await page.goto(url)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'arcano')
    // El servidor pintó Amakna en el botón; la isla de la cabecera lo pone al día.
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Torrente Arcano, modo oscuro')
  })

  test('un tema de Premium sin la pista pinta Amakna y la cookie lo guarda', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: 'ta-theme', value: 'ocre', url: baseURL! }])
    await open(page)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'amakna')
    await expect(page.locator('html')).not.toHaveAttribute('data-premium', '')
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Amakna, modo oscuro')
    const cookies = await context.cookies()
    expect(cookies.find((cookie) => cookie.name === 'ta-theme')?.value).toBe('ocre')
  })

  test('con la pista de Premium, la cookie con bonta lo pinta y el selector lo dice', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      { name: 'ta-theme', value: 'bonta', url: baseURL! },
      premiumHint(baseURL),
    ])
    await page.goto(url)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'bonta')
    await expect(page.locator('html')).toHaveAttribute('data-premium', '')
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Bonta, modo oscuro')
  })

  test('la cookie del modo claro lo pinta y el interruptor la sigue', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: 'ta-mode', value: 'light', url: baseURL! }])
    await open(page)
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
    // El interruptor vive dentro del desplegable cerrado: se ve al abrir «Apariencia».
    await expect(page.locator('.tp-pop .mode-switch')).toHaveAttribute('aria-checked', 'true')
    // Y el nombre del engranaje dice el modo, aunque el servidor pintó el oscuro.
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Amakna, modo claro')
  })
})

test.describe('tema antes del primer pintado', () => {
  test('sin cookie, el de localStorage, y reescribe la cookie', async ({ page, context }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem('ta-theme', 'arcano')
      } catch (error) {
        throw new Error(`Sin localStorage en la prueba: ${String(error)}`)
      }
    })
    await page.goto(url)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'arcano')
    // El servidor pintó Amakna en el botón; la isla de la cabecera lo pone al día.
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Torrente Arcano, modo oscuro')
    const cookies = await context.cookies()
    expect(cookies.find((cookie) => cookie.name === 'ta-theme')?.value).toBe('arcano')
  })
})

test.describe('selector de tema', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('es un engranaje sin borde ni flecha, con el tema y el modo en su nombre', async ({
    page,
  }) => {
    await open(page)
    const button = picker(page)
    await expect(button).toHaveAccessibleName('Apariencia: Amakna, modo oscuro')
    await expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    const controls = await button.getAttribute('aria-controls')
    expect(controls).toBeTruthy()
    await expect(page.locator(`[id="${controls}"]`)).toHaveRole('dialog')
    await expect(page.locator('.tp-chev')).toHaveCount(0)
    // Como los demás botones de icono: 2,75rem (44px; con la raíz al 110 %, 48,4px), sin borde.
    const rem = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    )
    const box = (await button.boundingBox())!
    expect(box.width).toBeCloseTo(2.75 * rem, 0)
    expect(box.height).toBeCloseTo(2.75 * rem, 0)
    expect(await button.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px')
    // El interruptor de modo ya no va suelto en la barra: está dentro del desplegable.
    await expect(page.locator('.site-hdr__act > .mode-switch')).toHaveCount(0)
    await expect(page.locator('.tp-pop .mode-switch')).toHaveCount(1)
    await expect(popover(page)).toBeHidden()
  })

  test('el engranaje gira 45° al pasar el ratón y 90° mientras está abierto', async ({ page }) => {
    await open(page)
    const turn = () =>
      picker(page)
        .locator('.tp-gear')
        .evaluate((el) => {
          const { transform } = getComputedStyle(el)
          if (transform === 'none') return 0
          const [a, b] = transform
            .replace(/^matrix\(|\)$/g, '')
            .split(', ')
            .map(Number)
          return Math.round((Math.atan2(b, a) * 180) / Math.PI)
        })
    expect(await turn()).toBe(0)
    await picker(page).hover()
    await expect.poll(turn).toBe(45)
    await picker(page).click()
    await expect(popover(page)).toBeVisible()
    await page.mouse.move(700, 600)
    await expect.poll(turn).toBe(90)
  })

  test('con movimiento reducido, el engranaje no gira', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    await picker(page).click()
    await expect(popover(page)).toBeVisible()
    const transform = await picker(page)
      .locator('.tp-gear')
      .evaluate((el) => getComputedStyle(el).transform)
    expect(transform).toBe('none')
  })

  test('el desplegable lleva «Modo» con su nombre y el interruptor, y «Tema» con las muestras', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    await expect(popover(page)).toBeVisible()
    await expect(popover(page).locator('.tp-mode__t')).toHaveText('ModoOscuro')
    await expect(modeSwitch(page)).toBeVisible()
    await expect(menu(page)).toBeVisible()
    const rem = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    )
    // Al entrar crece del 97 %: se mide cuando ha llegado.
    await expect
      .poll(async () => (await popover(page).boundingBox())!.width)
      .toBeCloseTo(22 * rem, 0)
  })

  test('el interruptor cambia el modo sin cerrar el desplegable y su nombre se pone al día', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    await expect(popover(page)).toBeVisible()
    await modeSwitch(page).click()
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
    await expect(popover(page)).toBeVisible()
    await expect(popover(page).locator('.tp-mode__t')).toHaveText('ModoClaro')
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Amakna, modo claro')
    await expect(modeSwitch(page)).toHaveAttribute('aria-checked', 'true')
  })

  test('«Tema» ofrece los gratis, con el actual marcado, y «Premium» los suyos con candado', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(menu(page)).toBeVisible()
    await expect(popover(page)).toBeVisible()
    await expect(picker(page)).toHaveAttribute('aria-expanded', 'true')
    const items = menu(page).getByRole('menuitemradio')
    await expect(items).toHaveText(FREE_VISIBLE)
    const premium = premiumMenu(page).getByRole('menuitemradio')
    await expect(premium).toHaveText(PREMIUM_VISIBLE)
    for (const item of await premium.all()) {
      await expect(item).toHaveAttribute('aria-disabled', 'true')
      await expect(item).toHaveAccessibleDescription(/Estos temas son de Premium\./)
    }
    await expect(popover(page).locator('.tp-opt__lock')).toHaveCount(3)
    await expect(popover(page).getByRole('link', { name: 'Ver Premium' })).toHaveAttribute(
      'href',
      '/premium',
    )
    await expect(menu(page).getByRole('menuitemradio', { name: 'Torrente Arcano' })).toBeVisible()
    await expect(menu(page).getByRole('menuitemradio', { name: 'Amakna' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(menu(page).getByRole('menuitemradio', { name: 'Amakna' })).toBeFocused()
  })

  test('cada muestra pinta el sombrero en el acento de su tema, en el modo actual', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(menu(page)).toBeVisible()
    const swatches = swatchesOf(page)
    await expect(swatches).toHaveCount(5)
    const seen = new Set<string>()
    for (const swatch of await swatches.all()) {
      await expect(swatch).toHaveAttribute('data-mode', 'dark')
      const { fill, accent } = await swatch.evaluate((el) => ({
        fill: getComputedStyle(el.querySelector('path')!).fill,
        accent: getComputedStyle(el).getPropertyValue('--t-accent').trim(),
      }))
      expect(fill).toBe(hexToRgb(accent))
      seen.add(fill)
    }
    expect(seen.size).toBe(5)
  })

  test('las flechas (también izquierda y derecha) mueven el foco, Enter aplica el tema y se guarda', async ({
    page,
    context,
  }) => {
    await open(page)
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(menu(page)).toBeVisible()
    await expect(menu(page).getByRole('menuitemradio', { name: 'Amakna' })).toBeFocused()
    await page.keyboard.press('ArrowRight')
    const arcano = menu(page).getByRole('menuitemradio', { name: 'Torrente Arcano' })
    await expect(arcano).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    // Recorren los dos menús: antes de Amakna, la última de Premium.
    await expect(premiumMenu(page).getByRole('menuitemradio', { name: 'Ocre' })).toBeFocused()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')

    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-theme', 'arcano')
    await expect(arcano).toHaveAttribute('aria-checked', 'true')
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Torrente Arcano, modo oscuro')
    const cookies = await context.cookies()
    expect(cookies.find((cookie) => cookie.name === 'ta-theme')?.value).toBe('arcano')
    expect(await page.evaluate(() => localStorage.getItem('ta-theme'))).toBe('arcano')

    await page.reload()
    await expect(html).toHaveAttribute('data-theme', 'arcano')
    await expect(picker(page)).toHaveAccessibleName('Apariencia: Torrente Arcano, modo oscuro')
  })

  test('un clic aplica el tema y cambia los colores de la página', async ({ page }) => {
    await open(page)
    const background = () =>
      page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
    const before = await background()
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(menu(page)).toBeVisible()
    await menu(page).getByRole('menuitemradio', { name: 'Torrente Arcano' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'arcano')
    await expect.poll(background).not.toBe(before)
  })

  test('sin Premium, un clic en un tema de Premium no lo pone ni lo guarda', async ({
    page,
    context,
  }) => {
    await open(page)
    await picker(page).click()
    await expect(premiumMenu(page)).toBeVisible()
    // Playwright no hace clic en un elemento aria-disabled; el navegador sí lo entrega.
    await premiumMenu(page).getByRole('menuitemradio', { name: 'Bonta' }).click({ force: true })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'amakna')
    const cookies = await context.cookies()
    expect(cookies.find((cookie) => cookie.name === 'ta-theme')).toBeUndefined()
  })

  test('con la pista de Premium, sus temas se escogen y no hay candado', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([premiumHint(baseURL)])
    await open(page)
    await picker(page).click()
    await expect(premiumMenu(page)).toBeVisible()
    await expect(popover(page).locator('.tp-lock')).toBeHidden()
    await expect(popover(page).locator('.tp-opt__lock').first()).toBeHidden()
    const bonta = premiumMenu(page).getByRole('menuitemradio', { name: 'Bonta' })
    await expect(bonta).toHaveAttribute('aria-disabled', 'false')
    await bonta.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'bonta')
    await expect(bonta).toHaveAttribute('aria-checked', 'true')
    const cookies = await context.cookies()
    expect(cookies.find((cookie) => cookie.name === 'ta-theme')?.value).toBe('bonta')
  })

  test('la flecha abajo en el botón abre el menú en el tema actual', async ({ page }) => {
    await open(page)
    await picker(page).focus()
    await page.keyboard.press('ArrowDown')
    await expect(menu(page)).toBeVisible()
    await expect(menu(page).getByRole('menuitemradio', { name: 'Amakna' })).toBeFocused()
  })

  test('Escape cierra y devuelve el foco al botón', async ({ page }) => {
    await open(page)
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu(page)).toBeHidden()
    await expect(picker(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(picker(page)).toBeFocused()
  })

  test('Tab y Mayús+Tab pasan del interruptor a las muestras sin cerrar; salir del todo cierra', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    await expect(popover(page)).toBeVisible()
    const amakna = menu(page).getByRole('menuitemradio', { name: 'Amakna' })
    await expect(amakna).toBeFocused()
    // Solo la muestra marcada entra con Tab.
    await page.keyboard.press('Shift+Tab')
    await expect(modeSwitch(page)).toBeFocused()
    await expect(popover(page)).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(amakna).toBeFocused()
    await expect(popover(page)).toBeVisible()
    // Después, «Ver Premium» del candado, también dentro.
    await page.keyboard.press('Tab')
    await expect(popover(page).getByRole('link', { name: 'Ver Premium' })).toBeFocused()
    await expect(popover(page)).toBeVisible()
    // Más allá del último (el foco sale del desplegable): se cierra.
    await page.keyboard.press('Tab')
    await expect(popover(page)).toBeHidden()
    await expect(picker(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('Escape con el foco en el interruptor también cierra y devuelve el foco', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    await modeSwitch(page).focus()
    await page.keyboard.press('Escape')
    await expect(popover(page)).toBeHidden()
    await expect(picker(page)).toBeFocused()
  })

  test('un clic fuera cierra y devuelve el foco al botón', async ({ page }) => {
    await open(page)
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(menu(page)).toBeVisible()
    await page.mouse.click(700, 600)
    await expect(menu(page)).toBeHidden()
    await expect(picker(page)).toBeFocused()
  })

  test('la muestra marcada lleva un aro y enseña la barra y el fondo del tema', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    await expect(menu(page)).toBeVisible()
    const ring = (name: string) =>
      popover(page)
        .getByRole('menuitemradio', { name })
        .locator('.tp-sw')
        .evaluate((el) => getComputedStyle(el).boxShadow)
    expect(await ring('Amakna')).not.toBe('none')
    expect(await ring('Bonta')).toBe('none')
    // El trozo del fondo de la página, abajo: no es el color de la barra.
    const colors = await premiumMenu(page)
      .getByRole('menuitemradio', { name: 'Bonta' })
      .locator('.tp-sw')
      .evaluate((el) => ({
        bar: getComputedStyle(el).backgroundColor,
        bg: getComputedStyle(el, '::after').backgroundColor,
      }))
    expect(colors.bg).not.toBe(colors.bar)
  })

  test('las muestras siguen el modo', async ({ page }) => {
    await open(page)
    await picker(page).click()
    await expect(popover(page)).toBeVisible()
    await modeSwitch(page).click()
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
    await expect(menu(page)).toBeVisible()
    for (const swatch of await swatchesOf(page).all()) {
      await expect(swatch).toHaveAttribute('data-mode', 'light')
    }
  })
})

test.describe('selector de tema en un móvil', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('el desplegable es un panel fijo bajo la cabecera, dentro de la pantalla', async ({
    page,
  }) => {
    await open(page)
    await picker(page).click()
    // La lógica del menú llega con import() al primer clic.
    await expect(popover(page)).toBeVisible()
    // Entra con una transición (se desplaza y escala): se mide cuando ha llegado.
    await popover(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const header = (await page.locator('[data-site-header]').boundingBox())!
    const box = (await popover(page).boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    // Las muestras de cada menú caben en una fila y el interruptor, a su lado del nombre.
    for (const tiles of [menu(page), premiumMenu(page)]) {
      const rows = new Set(
        await Promise.all(
          (await tiles.getByRole('menuitemradio').all()).map(
            async (tile) => (await tile.boundingBox())!.y,
          ),
        ),
      )
      expect(rows.size).toBe(1)
    }
    await expect(modeSwitch(page)).toBeVisible()
  })
})

function hexToRgb(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

// La barra del navegador del móvil toma el color de la barra de la cabecera (--color-bar):
// el servidor la pinta con el tema por defecto y la página la pone al día con la elección del
// visitante y al cambiar de modo o tema.
test.describe('color de la barra del navegador', () => {
  test('sin JavaScript la pinta el servidor, siempre la de Amakna oscuro', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    await context.addCookies([
      { name: 'ta-theme', value: 'bonta', url: baseURL! },
      { name: 'ta-mode', value: 'light', url: baseURL! },
    ])
    const page = await context.newPage()
    await page.goto(url)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      /^#000(000)?$/,
    )
    await context.close()
  })

  test('con las cookies de Bonta claro (y Premium), la página la pone al día', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      { name: 'ta-theme', value: 'bonta', url: baseURL! },
      { name: 'ta-mode', value: 'light', url: baseURL! },
      premiumHint(baseURL),
    ])
    await open(page)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      /^#(fff|ffffff)$/,
    )
  })

  test('sin cookies es la barra de Amakna oscuro, y sigue al interruptor de modo', async ({
    page,
  }) => {
    await open(page)
    const meta = page.locator('meta[name="theme-color"]')
    // El CSS compilado puede acortar el negro a #000: los dos son el mismo color.
    await expect(meta).toHaveAttribute('content', /^#000(000)?$/)
    await picker(page).click()
    await modeSwitch(page).click()
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
    await expect(meta).toHaveAttribute('content', '#fffdf8')
  })
})
