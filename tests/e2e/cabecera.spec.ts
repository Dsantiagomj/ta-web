import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { MODES, THEMES } from '../../src/lib/theme/theme.ts'
import { computedContrast } from './colors.ts'
import { seedAchievement } from './seed/achievements.ts'
import { seedChecklists } from './seed/checklists.ts'
import { expectFilledButton } from './filled-button.ts'
import { frame } from './frame.ts'
import { seedDofus } from './seed/dofus-guides.ts'
import { draftGuide, seedGuide } from './seed/guides.ts'
import { seedPages } from './seed/pages.ts'

// La cabecera y el pie de todo el sitio (DESIGN.md, Layout: Header y Footer).

const url = `/${seedGuide.slug}`
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Espera a la isla de la cabecera: sin ella, los atajos de teclado no hacen nada. */
async function open(page: Page) {
  await page.goto(url)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

const INDEX = '/api/search/guides'

/** Las guías que encuentra la búsqueda, por slug. */
type IndexRow = [string, string, string | null, number | null]

async function axe(page: Page, selector: string) {
  const results = await new AxeBuilder({ page }).include(selector).withTags(WCAG).analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
}

test.describe('cabecera', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('tiene un desplegable por sección; Juegos y Almanax son enlaces', async ({ page }) => {
    await open(page)
    const nav = page.getByRole('navigation', { name: 'Principal' })
    // Clases y Mazmorras aún no tienen páginas («Próximamente»): no salen.
    await expect(nav.locator('.site-nav__item > .np')).toHaveText([
      'Misiones',
      'Dofus',
      'Checklists',
      'Comunidad',
      'Juegos',
      'Almanax',
    ])
    for (const name of ['Misiones', 'Dofus', 'Checklists', 'Comunidad']) {
      await expect(nav.getByRole('button', { name, exact: true })).toBeVisible()
    }
    await expect(nav.getByRole('link', { name: 'Juegos' })).toHaveAttribute('href', '/juegos')
    await expect(nav.getByRole('link', { name: 'Almanax' })).toHaveAttribute('href', '/almanax')

    const dofus = nav.getByRole('button', { name: 'Dofus', exact: true })
    await dofus.click()
    await expect(dofus).toHaveAttribute('aria-expanded', 'true')
    const panel = page.locator('#menu-dofus')
    // Los Dofus salen de la colección de guías de Dofus: los tres sembrados, en su orden.
    await expect(panel.locator('.art-grid--eggs > li')).toHaveCount(3)
    // El que aún no tiene guía publicada no es un enlace.
    await expect(panel.locator('.egg-soon')).toHaveCount(1)
    await expect(panel.getByRole('link', { name: 'Jyfus' })).toHaveCount(0)
    await expect(panel.getByRole('link', { name: 'Dofus Ocre' })).toHaveAttribute(
      'href',
      '/dofus-ocre',
    )
    await expect(panel.getByRole('link', { name: 'Ver todas las guías de Dofus' })).toHaveAttribute(
      'href',
      '/guias-dofus',
    )
    // Las imágenes del juego cargan.
    for (const img of await panel.locator('img').all()) {
      await expect
        .poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
        .toBeGreaterThan(0)
    }

    // Esc lo cierra y el foco vuelve a su botón.
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(dofus).toBeFocused()

    // Abrir otro cierra el anterior; un clic fuera los cierra todos.
    await dofus.click()
    await nav.getByRole('button', { name: 'Misiones' }).click()
    await expect(panel).toBeHidden()
    await expect(page.locator('#menu-misiones')).toBeVisible()
    await page.mouse.click(1300, 700)
    await expect(page.locator('#menu-misiones')).toBeHidden()
  })

  test('abrir un panel a mitad de página no la mueve', async ({ page }) => {
    await open(page)
    await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }))
    const y = await page.evaluate(() => scrollY)
    expect(y).toBeGreaterThan(300)
    // El clic, desde la página: el de Playwright ya la mueve él para llegar al botón.
    await page.locator('.np[aria-controls="menu-dofus"]').dispatchEvent('click')
    await expect(page.locator('#menu-dofus')).toBeVisible()
    // Lo que tarda en irse una sección del menú del móvil, y el salto si lo hubiera.
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => scrollY)).toBe(y)
  })

  test('el panel de Dofus lleva, con el botón relleno, a todas las guías', async ({ page }) => {
    await open(page)
    await page.locator('.np[aria-controls="menu-dofus"]').click()
    const panel = page.locator('#menu-dofus')
    const guides = panel.getByRole('link', { name: 'Ver todas las guías de Dofus' })
    await expect(guides).toHaveAttribute('href', '/guias-dofus')
    await expectFilledButton(guides)
    // Sin cuentas en este servidor, el Planificador no sale (cuentas-cabecera).
    await expect(panel.getByRole('link', { name: 'Planificador' })).toHaveCount(0)
  })

  test('Comunidad abre el Discord en otra pestaña, y pasa axe', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Comunidad', exact: true }).click()
    const panel = page.locator('#menu-comunidad')
    // Sin cuentas en este servidor, el Tablero y el Intercambio no salen (cuentas-cabecera).
    await expect(panel.getByRole('link')).toHaveCount(1)
    const discord = panel.getByRole('link', { name: /^Discord/ })
    await expect(discord).toHaveAttribute('href', 'https://discord.gg/wgCxwd7b3r')
    await expect(discord).toHaveAttribute('target', '_blank')
    expect(await axe(page, '#menu-comunidad')).toEqual([])
  })

  test('el «Ver todo» del panel de Misiones es el mismo botón relleno', async ({ page }) => {
    await open(page)
    await page.locator('.np[aria-controls="menu-misiones"]').click()
    const link = page.locator('#menu-misiones').getByRole('link', { name: 'Ver todo' })
    await expect(link).toHaveClass(/all-link/)
    await expectFilledButton(link)
  })

  test('la ficha de cada panel es plana, sin degradado', async ({ page }) => {
    await open(page)
    for (const key of ['misiones', 'dofus', 'checklists', 'comunidad']) {
      await page.locator(`.np[aria-controls="menu-${key}"]`).click()
      const tile = page.locator(`#menu-${key} .panel__tile`)
      await expect(tile).toHaveCSS('background-image', 'none')
    }
  })

  test('con el teclado: Tab entra al panel y salir con Tab lo cierra', async ({ page }) => {
    await open(page)
    const button = page.getByRole('button', { name: 'Misiones' })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#menu-misiones')).toBeVisible()
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
    await expect(page.locator('#menu-misiones')).toBeHidden()
  })

  test('las flechas recorren los enlaces del panel abierto', async ({ page }) => {
    await open(page)
    const button = page.getByRole('button', { name: 'Dofus', exact: true })
    await button.focus()
    await page.keyboard.press('Enter')
    const links = page.locator('#menu-dofus a')
    await page.keyboard.press('ArrowDown')
    await expect(links.nth(0)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(links.nth(1)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(links.nth(0)).toBeFocused()
    await page.keyboard.press('End')
    await expect(links.last()).toBeFocused()
    await page.keyboard.press('Home')
    await expect(links.nth(0)).toBeFocused()
  })

  test('Ctrl K abre la búsqueda, encuentra sin tildes y Esc la cierra', async ({ page }) => {
    await open(page)
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('searchbox')).toBeFocused()
    // Con una letra pide otra; desde dos, busca.
    await page.keyboard.type('d')
    await expect(dialog.getByRole('status')).toHaveText('Escribe una letra más para buscar.')
    await page.keyboard.type('ofawa')
    await expect(dialog.getByRole('status')).toHaveText('1 resultado')
    await expect(dialog.getByRole('link', { name: 'Dofawa' })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(dialog.getByRole('link', { name: 'Dofawa' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('la búsqueda encuentra las guías publicadas y pide el índice al abrirse', async ({
    page,
  }) => {
    const requests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes(INDEX)) requests.push(request.url())
    })
    await page.goto('/')
    await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
    // Nada se pide al cargar la página: el índice llega al abrir la búsqueda.
    expect(requests).toHaveLength(0)

    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    const box = dialog.getByRole('searchbox')
    await page.keyboard.type('SEIS pies')
    const quests = dialog.getByRole('region', { name: 'Misiones' })
    const link = quests.getByRole('link', { name: new RegExp(seedGuide.title) })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', `/${seedGuide.slug}`)
    await expect(link).toContainText(`Nivel ${seedGuide.level} · ${seedGuide.achievement.name}`)
    await expect(dialog.getByRole('status')).toHaveText('1 misión')
    // Lo que encaja va resaltado, sin tildes ni mayúsculas.
    await expect(link.locator('mark')).toHaveText(['Seis', 'pies'])

    // Un borrador no sale nunca.
    await box.fill(draftGuide.title)
    await expect(dialog.getByRole('status')).toHaveText(/^No encontramos nada con «/)
    await expect(dialog.getByRole('region', { name: 'Misiones' })).toHaveCount(0)

    // Cerrar y abrir no lo pide otra vez.
    await dialog.getByRole('button', { name: 'Esc' }).click()
    await expect(dialog).toBeHidden()
    await page.keyboard.press('Control+k')
    await box.fill('seis pies')
    await expect(link).toBeVisible()
    expect(requests).toHaveLength(1)

    // Las flechas llegan a la misión y Enter la abre.
    await page.keyboard.press('ArrowDown')
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/${seedGuide.slug}$`))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  })

  test('la búsqueda encuentra los logros publicados y los metalogros que se abren', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    const box = dialog.getByRole('searchbox')
    await box.fill('ocasion')
    const logro = dialog
      .getByRole('region', { name: 'Logros' })
      .getByRole('link', { name: /La ocasión hace al ladrón/ })
    await expect(logro).toHaveAttribute('href', '/la-ocasion-hace-al-ladron')
    await expect(logro).toContainText('Astrub · 3 misiones')
    await expect(dialog.getByRole('status')).toHaveText('1 logro')

    // Un metalogro lleva a su panel del índice.
    await box.fill('astrub')
    const metalogro = dialog
      .getByRole('region', { name: 'Metalogros' })
      .getByRole('link', { name: /^Astrub/ })
    await expect(metalogro).toHaveAttribute('href', '/metalogros#astrub')

    // Lo que está En preparación no sale: ni un logro ni un metalogro sin nada publicado.
    await box.fill('biblioteca')
    await expect(dialog.getByRole('region', { name: 'Logros' })).toHaveCount(0)
    await box.fill('templo')
    await expect(dialog.getByRole('region', { name: 'Metalogros' })).toHaveCount(0)

    await box.fill('ocasion')
    await page.keyboard.press('ArrowDown')
    await expect(logro).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/la-ocasion-hace-al-ladron$/)
  })

  test('al abrirse, antes de escribir, dice que las misiones están cargando', async ({ page }) => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(`**${INDEX}`, async (route) => {
      await held
      await route.continue()
    })
    await open(page)
    await page.keyboard.press('Control+k')
    const status = page.getByRole('dialog', { name: 'Buscar en el sitio' }).getByRole('status')
    await expect(status).toHaveText('Cargando las misiones…')
    release()
    // Vacía, la línea de estado se oculta (.sdlg__st:empty) y deja de tener rol.
    await expect(page.locator('#buscar-st')).toBeEmpty()
  })

  test('si el índice no carga, lo dice y lo reintenta al abrir otra vez', async ({ page }) => {
    await page.route(`**${INDEX}`, (route) => route.abort())
    await open(page)
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    await page.keyboard.type('seis pies')
    await expect(dialog.getByRole('status')).toContainText('No se pudieron cargar las misiones')

    await page.unroute(`**${INDEX}`)
    await dialog.getByRole('button', { name: 'Esc' }).click()
    await expect(dialog).toBeHidden()
    await page.keyboard.press('Control+k')
    await expect(
      dialog.getByRole('region', { name: 'Misiones' }).getByRole('link', { name: /Seis pies/ }),
    ).toBeVisible()
    await expect(dialog.getByRole('status')).toHaveText('1 misión')
  })

  test('el índice es público, cacheable y solo lleva lo publicado', async ({ request }) => {
    const response = await request.get(INDEX, { headers: { 'Accept-Encoding': 'gzip' } })
    expect(response.status()).toBe(200)
    expect(response.headers()['content-encoding']).toBe('gzip')
    expect(response.headers()['vary']).toMatch(/Accept-Encoding/i)
    expect(response.headers()['cache-control']).toMatch(/^public, max-age=\d+/)
    const { guides } = (await response.json()) as { guides: IndexRow[] }
    const slugs = guides.map((row) => row[1])
    expect(slugs).toContain(seedGuide.slug)
    expect(slugs).toContain(seedGuide.prerequisite.slug)
    expect(slugs).not.toContain(draftGuide.slug)
  })

  test('la píldora de búsqueda mide 44px de alto y hasta 30rem, con «Ctrl K» si cabe', async ({
    page,
  }) => {
    await open(page)
    const rem = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    )
    const pill = page.locator('.spill')
    const box = (await pill.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.width).toBeLessThanOrEqual(30 * rem + 0.5)
    await expect(page.locator('.spill kbd')).toBeVisible()
    // La pista sale solo si cabe entera junto a «Ctrl K»; si no, queda «Buscar», nunca cortada.
    const hint = page.locator('.spill__hint')
    // Ni por los lados ni por abajo, donde se perdería la cola de la «g».
    const fits = () =>
      page.$eval(
        '.spill > span',
        (span) => span.scrollWidth <= span.clientWidth && span.scrollHeight <= span.clientHeight,
      )
    await page.setViewportSize({ width: 1728, height: 900 })
    await expect(hint).toBeVisible()
    await expect(pill).toHaveText(/^Buscar misiones, logros, Dofus/)
    expect(await fits()).toBe(true)
    // Más estrecha se queda en «Buscar» y el atajo; justo desde 1200px, el atajo sale si cabe.
    for (const width of [1536, 1440, 1366, 1200]) {
      await page.setViewportSize({ width, height: 900 })
      if (width > 1200) await expect(page.locator('.spill kbd')).toBeVisible()
      await expect(pill).toHaveText(/^Buscar/)
      expect(await fits(), `${width}px`).toBe(true)
    }
    // En la tableta (de 768 a 1199px) la píldora sigue, sin el atajo.
    await page.setViewportSize({ width: 900, height: 900 })
    await expect(pill).toBeVisible()
    await expect(page.locator('.spill kbd')).toBeHidden()
    await expect(page.getByRole('button', { name: 'Buscar (Ctrl K)' })).toBeHidden()
  })

  test('de 1200 a 1535px los dibujos del menú ceden su sitio a la búsqueda', async ({ page }) => {
    await open(page)
    const icons = page.locator('.np__i')
    for (const [width, shown] of [
      [1200, 0],
      [1535, 0],
      [1536, 6],
    ] as const) {
      await page.setViewportSize({ width, height: 900 })
      await expect(icons.filter({ visible: true })).toHaveCount(shown)
    }
  })

  // React precarga cada imagen sin carga diferida, se vea o no: competían con la primera pintura.
  test('los dibujos del menú no se precargan', async ({ request }) => {
    const html = await (await request.get(url)).text()
    expect(html).toContain('class="np__i"')
    // La ficha de los juegos solo está en el menú.
    expect(html).toContain('/img/juegos/ficha.webp')
    expect(html).not.toMatch(/<link rel="preload"[^>]*ficha\.webp/)
  })

  test('la búsqueda abierta desde el panel de Misiones devuelve el foco a su botón', async ({
    page,
  }) => {
    await open(page)
    const misiones = page.getByRole('button', { name: 'Misiones', exact: true })
    await misiones.click()
    await page
      .locator('#menu-misiones')
      .getByRole('button', { name: /Buscar una misión/ })
      .click()
    const search = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    await expect(search).toBeVisible()
    await expect(page.locator('#menu-misiones')).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(search).toBeHidden()
    await expect(misiones).toBeFocused()
  })

  test('los atajos de la búsqueda no abren nada con otro diálogo abierto', async ({ page }) => {
    await open(page)
    const link = page.getByRole('link', { name: /^Ver imagen a pantalla completa/ }).first()
    await link.scrollIntoViewIfNeeded()
    await link.click()
    const viewer = page.getByRole('dialog', { name: 'Imagen a pantalla completa' })
    await expect(viewer).toBeVisible()
    await page.keyboard.press('/')
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog', { name: 'Buscar en el sitio' })).toBeHidden()
    await expect(viewer).toBeVisible()
  })

  test('la cabecera es una barra plana y opaca desde arriba de la página', async ({ page }) => {
    await open(page)
    const bar = () =>
      page.locator('header.site-hdr').evaluate((header) => {
        const before = getComputedStyle(header, '::before')
        const probe = document.createElement('i')
        probe.style.color = 'var(--color-bar)'
        header.append(probe)
        const barColor = getComputedStyle(probe).color
        probe.style.color = 'var(--color-line)'
        const lineColor = getComputedStyle(probe).color
        probe.remove()
        return {
          opacity: before.opacity,
          background: before.backgroundColor === barColor,
          border: before.borderBottomColor === lineColor && before.borderBottomWidth === '1px',
          blur: before.backdropFilter,
          shadow: before.boxShadow,
          radius: before.borderTopLeftRadius,
        }
      })
    const flat = { opacity: '1', background: true, border: true, blur: 'none', shadow: 'none' }
    expect(await bar()).toMatchObject({ ...flat, radius: '0px' })
    // Al bajar no cambia nada.
    await page.mouse.wheel(0, 800)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    expect(await bar()).toMatchObject({ ...flat, radius: '0px' })
  })

  test('la sección en la que estás toma su color en el menú', async ({ page }) => {
    const pages: [string, string | null][] = [
      ['/', null],
      [`/${seedGuide.slug}`, 'misiones'],
      [`/${seedAchievement.slug}`, 'misiones'],
      ['/metalogros', 'misiones'],
      ['/guias-dofus', 'dofus'],
      [`/${seedDofus.ocre.slug}`, 'dofus'],
      ['/checklists', 'checklists'],
      [`/${seedChecklists.nebuloso.slug}`, 'checklists'],
      ['/juegos', 'juegos'],
      ['/almanax', 'almanax'],
      [`/${seedPages.emotes.slug}`, null],
    ]
    for (const [path, current] of pages) {
      await page.goto(path)
      const colors = await page.locator('.site-nav__item').evaluateAll((items) =>
        items.map((item) => {
          const probe = document.createElement('i')
          probe.style.color = 'var(--color-section)'
          item.append(probe)
          const section = getComputedStyle(probe).color
          probe.remove()
          const np = item.querySelector('.np')!
          return [item.getAttribute('data-section'), getComputedStyle(np).color === section]
        }),
      )
      expect(colors, path).toEqual(
        ['misiones', 'dofus', 'checklists', 'comunidad', 'juegos', 'almanax'].map((key) => [
          key,
          key === current,
        ]),
      )
    }
  })

  test('el menú va en Lexend 600 y en tinta; al pasar, en el color de la sección', async ({
    page,
  }) => {
    await page.goto('/')
    const item = page.locator('.site-nav__item[data-section="dofus"]')
    const np = item.locator('> .np')
    const look = () =>
      np.evaluate((el) => {
        const s = getComputedStyle(el)
        return { family: s.fontFamily.split(',')[0].replaceAll('"', ''), weight: s.fontWeight }
      })
    expect(await look()).toEqual({ family: 'Lexend', weight: '600' })
    const color = (expr: string) =>
      item.evaluate((el, value) => {
        const probe = document.createElement('i')
        probe.style.color = value
        el.append(probe)
        const out = getComputedStyle(probe).color
        probe.remove()
        return out
      }, expr)
    await expect(np).toHaveCSS('color', await color('var(--color-ink)'))
    await np.hover()
    await expect(np).toHaveCSS('color', await color('var(--color-section)'))
  })

  for (const mode of MODES) {
    test(`la cabecera abierta y el pie pasan axe en Amakna ${mode}`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await open(page)
      await page.getByRole('button', { name: 'Dofus', exact: true }).click()
      expect(await axe(page, 'body > header')).toEqual([])
      expect(await axe(page, 'body > footer')).toEqual([])
    })

    test(`«Apariencia» abierto pasa axe en Amakna ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await open(page)
      await page.getByRole('button', { name: /^Apariencia: / }).click()
      await expect(page.getByRole('dialog', { name: 'Apariencia' })).toBeVisible()
      expect(await axe(page, 'body > header')).toEqual([])
    })

    test(`la búsqueda va rellena del chip y el interruptor de modo, en la superficie, en Amakna ${mode}`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await open(page)
      const look = (selector: string) =>
        page.locator(selector).evaluate((el) => {
          const s = getComputedStyle(el)
          const probe = document.createElement('i')
          const token = (value: string) => {
            probe.style.color = value
            return getComputedStyle(probe).color
          }
          el.append(probe)
          const tokens = {
            chip: token('var(--color-chip)'),
            surface: token('var(--color-surface)'),
            line: token('var(--color-line)'),
          }
          probe.remove()
          return {
            background: s.backgroundColor,
            image: s.backgroundImage,
            border: s.borderTopColor,
            // En rem: desde 1024px la raíz mide el 110 %.
            radius:
              parseFloat(s.borderTopLeftRadius) /
              parseFloat(getComputedStyle(document.documentElement).fontSize),
            tokens,
          }
        })
      const spill = await look('.spill')
      expect(spill.background).toBe(spill.tokens.chip)
      expect(spill.border).toBe('rgba(0, 0, 0, 0)')
      expect(spill.radius).toBeCloseTo(0.625)
      const track = await look('.mode-switch [data-part="track"]')
      expect(track.background).toBe(track.tokens.surface)
      // El borde de un control, más fuerte que --color-line (3:1 sobre la barra, más abajo).
      expect(track.border).not.toBe(track.tokens.line)
      expect(track.image).toBe('none')
    })

    test(`los huecos de los iconos llevan el fondo del chip de coordenadas en Amakna ${mode}`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await open(page)
      const fill = (selector: string) =>
        page
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).backgroundColor)
      const chip = await fill('main .coord')
      // El hueco es un rombo (opción D de Torre): un cuadrado girado detrás del icono, con el
      // fondo y un marco de 2px; la caja del hueco no pinta nada.
      const well = await page
        .locator('main .well')
        .first()
        .evaluate((el) => {
          const diamond = getComputedStyle(el, '::before')
          return {
            box: getComputedStyle(el).backgroundColor,
            fill: diamond.backgroundColor,
            border: diamond.borderTopWidth,
            rotate: diamond.rotate,
          }
        })
      expect(well).toEqual({ box: 'rgba(0, 0, 0, 0)', fill: chip, border: '2px', rotate: '45deg' })
      await page.getByRole('button', { name: 'Misiones', exact: true }).click()
      expect(await fill('#menu-misiones .site-well')).toBe(chip)
    })
  }
})

test.describe('cabecera a 1200px, donde aparece el menú', () => {
  test.use({ viewport: { width: 1200, height: 800 } })

  test('ningún panel se sale de la pantalla', async ({ page }) => {
    await open(page)
    for (const key of ['misiones', 'dofus', 'checklists', 'comunidad']) {
      await page.locator(`.np[aria-controls="menu-${key}"]`).click()
      const box = (await page.locator(`#menu-${key}`).boundingBox())!
      expect(box.x, key).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, key).toBeLessThanOrEqual(1200)
      await page.keyboard.press('Escape')
    }
  })
})

for (const width of [1120, 1200, 1280, 1440, 1600]) {
  test(`a ${width}px los botones de la derecha acaban en el margen, no lo pasan`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page)
    const right = await page
      .locator('.site-hdr__act')
      .evaluate((el) =>
        Math.max(...[...el.children].map((child) => child.getBoundingClientRect().right)),
      )
    expect(right).toBeLessThanOrEqual(frame(width).right + 0.5)
  })
}

// Ningún grupo de la cabecera pisa a otro a ningún ancho, ni el texto más ancho de Linux (CI,
// unos 9px más que en macOS) los junta: entre el logo y el menú, la búsqueda y los botones queda
// al menos el hueco de la rejilla. La búsqueda va centrada hasta 1199px; desde 1200px, junto a
// los botones, y mide lo que le deja el menú.
for (const width of [
  768, 900, 1024, 1199, 1200, 1240, 1280, 1366, 1440, 1500, 1535, 1536, 1600, 1728, 1920, 2400,
]) {
  test(`a ${width}px la cabecera no se pisa y la búsqueda está en su sitio`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page)
    const m = await page.evaluate(() => {
      const visible = (el: Element) => el.getBoundingClientRect().width > 0
      const right = (el: Element) => el.getBoundingClientRect().right
      const left = (el: Element) => el.getBoundingClientRect().left
      const nav = document.querySelector('.site-nav')!
      const end = visible(nav) ? nav : document.querySelector('.site-hdr .lockup')!
      const act = [...document.querySelector('.site-hdr__act')!.children].filter(visible)
      const pill = document.querySelector('.site-hdr .spill')!
      return {
        leftEnd: right(end),
        pillLeft: left(pill),
        pillRight: right(pill),
        actLeft: left(act[0]!),
        actRight: Math.max(...act.map(right)),
        center: (left(pill) + right(pill)) / 2,
      }
    })
    expect(m.leftEnd).toBeLessThanOrEqual(m.pillLeft - 8)
    expect(m.pillRight).toBeLessThanOrEqual(m.actLeft - 8)
    expect(m.actRight).toBeLessThanOrEqual(frame(width).right + 0.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    if (width >= 1200) expect(m.actLeft - m.pillRight).toBeLessThanOrEqual(24)
    // A 768px ni 20rem caben centrados: se corre lo justo.
    else if (width >= 900) expect(Math.abs(m.center - width / 2)).toBeLessThanOrEqual(2)
  })
}

test.describe('los controles de la cabecera', () => {
  for (const theme of THEMES) {
    for (const mode of MODES) {
      test(`el engranaje y el interruptor de modo se ven sobre la barra (3:1) en ${theme} ${mode}`, async ({
        page,
        context,
        baseURL,
      }) => {
        await context.addCookies([
          { name: 'ta-theme', value: theme, url: baseURL! },
          // Los de Premium se pintan con la pista (applyPremium, picker-ui.ts).
          { name: 'ta-premium', value: '1', url: baseURL! },
          { name: 'ta-mode', value: mode, url: baseURL! },
        ])
        await page.goto(url)
        const bar = await page
          .locator('.site-hdr')
          .evaluate((el) => getComputedStyle(el, '::before').backgroundColor)
        // El engranaje no lleva borde: su trazo (el color del icono) pide 3:1 sobre la barra.
        const gear = await page.locator('.tp-btn').evaluate((el) => getComputedStyle(el).color)
        expect(computedContrast(gear, bar), '.tp-btn').toBeGreaterThanOrEqual(3)
        const border = await page
          .locator('.mode-switch [data-part="track"]')
          .evaluate((el) => getComputedStyle(el).borderTopColor)
        expect(computedContrast(border, bar), 'interruptor').toBeGreaterThanOrEqual(3)
        // El glifo del logo es un corte: del color de la barra que tiene debajo.
        const glyph = await page
          .locator('.site-hdr .lockup [data-part="glyph"]')
          .evaluate((el) => getComputedStyle(el).stroke)
        expect(glyph).toBe(bar)
      })
    }
  }

  test('los huevos del interruptor de modo no llevan brillo', async ({ page }) => {
    await page.goto(url)
    const filters = await page
      .locator('.mode-switch [data-part="egg"]')
      .evaluateAll((eggs) => eggs.map((egg) => getComputedStyle(egg).filter))
    for (const filter of filters) expect(filter).not.toMatch(/drop-shadow/)
  })

  test('el anillo de foco del logo tiene las esquinas redondas', async ({ page }) => {
    await page.goto(url)
    const radius = await page
      .locator('.site-hdr .lockup')
      .evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))
    expect(radius).toBeGreaterThan(0)
  })

  test('el menú de temas va en Lexend', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: /^Apariencia: / }).click()
    for (const selector of ['.tp-pop__h', '.tp-opt']) {
      const family = await page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replaceAll('"', ''))
      expect(family, selector).toBe('Lexend')
    }
  })

  test('en el móvil, «Apariencia» abierto se distingue del cerrado', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    const button = page.getByRole('button', { name: /^Apariencia: / })
    const look = () =>
      button.evaluate((el) => {
        const s = getComputedStyle(el)
        return `${s.backgroundColor} ${s.borderTopColor}`
      })
    const closed = await look()
    await button.dispatchEvent('click')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(look).not.toBe(closed)
  })
})

test.describe('cabecera en una pantalla baja', () => {
  test.use({ viewport: { width: 1440, height: 560 } })

  test('el panel no pasa del borde inferior y se desplaza por dentro', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Dofus', exact: true }).click()
    const panel = page.locator('#menu-dofus')
    const box = (await panel.boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(560)
    const last = panel.getByRole('link', { name: 'Ver todas las guías de Dofus' })
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
  })
})

test.describe('cabecera en el móvil', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const width of [390, 1024]) {
    test(`a ${width}px, la barra del menú abierto es la de la cabecera: el logo no salta`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await open(page)
      const header = await page.locator('.site-hdr .lockup').boundingBox()
      const bar = await page
        .locator('.site-hdr')
        .evaluate((el) => getComputedStyle(el, '::before').backgroundColor)
      await page.getByRole('button', { name: 'Menú' }).click()
      const top = page.locator('.sheet__top')
      await expect(top).toBeVisible()
      await expect(top).toHaveCSS('background-color', bar)
      // El menú baja desde arriba: se mide cuando ha llegado.
      await expect.poll(async () => (await top.boundingBox())?.y).toBe(0)
      const sheet = (await top.locator('.lockup').boundingBox())!
      expect(sheet.x).toBeCloseTo(header!.x, 0)
      expect(sheet.y).toBeCloseTo(header!.y, 0)
    })
  }

  test('la barra va pegada arriba y de borde a borde, sin esquinas ni sombra', async ({ page }) => {
    await open(page)
    const header = page.locator('[data-site-header]')
    expect(await header.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390 })
    const before = await header.evaluate((el) => {
      const s = getComputedStyle(el, '::before')
      return { radius: s.borderTopLeftRadius, shadow: s.boxShadow, left: s.borderLeftWidth }
    })
    expect(before).toEqual({ radius: '0px', shadow: 'none', left: '0px' })
    // Al bajar sigue arriba del todo.
    await page.mouse.wheel(0, 600)
    await expect.poll(async () => (await header.boundingBox())?.y).toBe(0)
  })

  test('la hamburguesa abre el menú con las secciones, que se abren de una en una', async ({
    page,
  }) => {
    await open(page)
    const burger = page.getByRole('button', { name: 'Menú' })
    await burger.click()
    const sheet = page.getByRole('dialog', { name: 'Menú' })
    await expect(sheet).toBeVisible()
    // Llega abierta Comunidad, y abrir otra la cierra.
    const community = sheet.getByRole('button', { name: /^Comunidad/ })
    await expect(community).toHaveAttribute('aria-expanded', 'true')
    await expect(sheet.locator('#sheet-comunidad').getByRole('link')).toBeVisible()
    const dofus = sheet.getByRole('button', { name: /^Dofus/ })
    await expect(dofus).toHaveAttribute('aria-expanded', 'false')
    await dofus.click()
    await expect(dofus).toHaveAttribute('aria-expanded', 'true')
    await expect(community).toHaveAttribute('aria-expanded', 'false')
    await expect(sheet.getByRole('link', { name: 'Dofus Ocre' })).toBeVisible()
    await expect(sheet.getByRole('link', { name: 'Ver todas las guías de Dofus' })).toBeVisible()
    // La que se cierra termina de irse: a medio apagar no pasaría el contraste.
    await expect(sheet.locator('#sheet-comunidad')).toBeHidden()
    // Clases y Mazmorras («Próximamente») tampoco salen en el menú del móvil.
    for (const name of ['Clases', 'Mazmorras']) await expect(sheet.getByText(name)).toHaveCount(0)
    expect(await axe(page, '#site-sheet')).toEqual([])

    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(burger).toBeFocused()
  })

  test('al cerrarse la sección de arriba, el botón que se pulsó sigue a la vista', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 480 })
    await open(page)
    await page.getByRole('button', { name: 'Menú' }).click()
    const sheet = page.getByRole('dialog', { name: 'Menú' })
    // La de Misiones es corta: se abre la de Checklists, la más alta de esta base.
    await sheet.getByRole('button', { name: /^Checklists/ }).click()
    const community = sheet.getByRole('button', { name: /^Comunidad/ })
    await community.click()
    await expect(sheet.locator('#sheet-checklists')).toBeHidden()
    await expect(community).toBeInViewport({ ratio: 1 })
  })

  test('en una pantalla táctil, el menú no enseña el atajo de teclado', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const touch = await context.newPage()
    await open(touch)
    await touch.getByRole('button', { name: 'Menú' }).click()
    const sheet = touch.getByRole('dialog', { name: 'Menú' })
    await sheet.getByRole('button', { name: /^Misiones/ }).click()
    const search = sheet.getByRole('button', { name: /Buscar una misión/ })
    await expect(search).toBeVisible()
    await expect(search.locator('kbd')).toBeHidden()
    await context.close()
  })

  test('la búsqueda abierta desde el menú devuelve el foco a la hamburguesa', async ({ page }) => {
    await open(page)
    const burger = page.getByRole('button', { name: 'Menú' })
    await burger.click()
    const sheet = page.getByRole('dialog', { name: 'Menú' })
    await sheet.getByRole('button', { name: /^Misiones/ }).click()
    await sheet.getByRole('button', { name: /Buscar una misión/ }).click()
    const search = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    await expect(search).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menú' })).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(search).toBeHidden()
    await expect(burger).toBeFocused()
  })

  test('el logo del menú lleva a la portada y cierra el menú', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Menú' }).click()
    const sheet = page.getByRole('dialog', { name: 'Menú' })
    await sheet.getByRole('link', { name: 'Torrente Arcano' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })

  test('no hay desbordamiento horizontal, tampoco a 320px', async ({ page }) => {
    await open(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    const bar = (await page.locator('.site-hdr__in').boundingBox())!
    const burger = (await page.getByRole('button', { name: 'Menú' }).boundingBox())!
    expect(burger.x + burger.width).toBeLessThanOrEqual(bar.x + bar.width + 1)
  })
})

test.describe('cabecera a 320px con el dedo', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })

  test('los botones miden 44px y la barra no desborda', async ({ page }) => {
    await open(page)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    for (const name of ['Buscar (Ctrl K)', /^Apariencia: /, 'Menú']) {
      const box = (await page.getByRole('button', { name }).boundingBox())!
      expect(box.width, String(name)).toBeGreaterThanOrEqual(44)
      expect(box.height, String(name)).toBeGreaterThanOrEqual(44)
    }
    // El Entrar de las cuentas (si están encendidas) tampoco pasa del borde.
    for (const control of await page.locator('.site-hdr__act > *').all()) {
      const box = await control.boundingBox()
      if (box) expect(box.x + box.width).toBeLessThanOrEqual(320)
    }
    const bar = (await page.locator('.site-hdr__in').boundingBox())!
    const burger = (await page.getByRole('button', { name: 'Menú' }).boundingBox())!
    expect(burger.x + burger.width).toBeLessThanOrEqual(bar.x + bar.width + 1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  })
})

test.describe('cabecera ancha con el dedo', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: true, isMobile: true })

  test('el botón Buscar y los del menú miden al menos 44px de alto', async ({ page }) => {
    await open(page)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const search = page.locator('.spill')
    await expect(search).toBeVisible()
    expect((await search.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const dofus = page.getByRole('button', { name: 'Dofus', exact: true })
    expect((await dofus.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
})

test.describe('pie', () => {
  const hand = (page: Page) =>
    page.getByRole('contentinfo').getByRole('navigation', { name: '¿A dónde vas ahora?' })

  test('una carta por cada sitio, Torre, el Discord, el Ko-fi y la banda legal, sin repetir enlaces', async ({
    page,
  }) => {
    await open(page)
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('heading', { name: 'Torre', exact: true })).toBeVisible()
    await expect(hand(page).locator('b')).toHaveText([
      'Misiones y logros',
      'Dofus',
      'Checklists',
      'Almanax',
      'Juegos',
    ])
    await expect(footer.getByRole('link', { name: /Únete al Discord/ })).toHaveAttribute(
      'href',
      'https://discord.gg/wgCxwd7b3r',
    )
    await expect(footer.getByRole('link', { name: /Apoya en Ko-fi/ })).toHaveAttribute(
      'href',
      'https://ko-fi.com/torrentearcano',
    )
    for (const name of ['Twitch', 'Kick', 'YouTube']) {
      await expect(footer.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveCount(1)
    }
    for (const name of ['Premium', 'Novedades', 'Aviso legal'])
      await expect(footer.getByRole('link', { name, exact: true })).toBeVisible()
    await expect(footer).toContainText(`© ${new Date().getFullYear()} Torrente Arcano`)

    const hrefs = await footer
      .locator('a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    const external = hrefs.filter((h) => h && h !== '#' && h !== '/')
    expect(new Set(external).size).toBe(external.length)
    expect(hrefs.join(' ')).not.toMatch(/instagram/i)
  })

  test('con el ratón, la carta sube, dice su frase y el zaap abre su paisaje', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    const card = hand(page).getByRole('link', { name: /^Dofus/ })
    await page.locator('.hand').evaluate((el) => el.scrollIntoView({ block: 'end' }))
    await expect(page.locator('.hand[data-deal]')).toHaveCount(1)
    // Hasta señalar una carta no se pide ningún paisaje.
    await expect(page.locator('.hand__trip[src]')).toHaveCount(0)
    await card.hover()
    await expect(card.locator('small')).toHaveCSS('opacity', '1')
    const land = page.locator('.hand__trip[data-on]')
    await expect(land).toHaveCount(1)
    await expect(land).toHaveAttribute('src', (await card.getAttribute('data-land'))!)
    await page.mouse.move(700, 5)
    await expect(land).toHaveCount(0)
  })

  test('con el teclado, la carta enfocada queda encima y con su anillo', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    await hand(page)
      .getByRole('link', { name: /^Misiones y logros/ })
      .focus()
    await page.keyboard.press('Tab')
    const card = hand(page).getByRole('link', { name: /^Dofus/ })
    await expect(card).toBeFocused()
    await expect(card.locator('.hand__face')).toHaveCSS('outline-style', 'solid')
    await expect(page.locator('.hand__trip[data-on]')).toHaveCount(1)
  })

  test('en el móvil las cartas se pasan con el dedo, con su frase a la vista', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    const list = page.locator('.hand__cards')
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(100)
    await expect(list.locator('small').first()).toHaveCSS('opacity', '1')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('las cartas ya están en su sitio', async ({ page }) => {
      await page.goto(`/${seedGuide.slug}`)
      const card = hand(page).getByRole('link', { name: /^Dofus/ })
      await expect(card).toBeVisible()
      await expect(page.locator('.hand__card').first()).toHaveCSS('translate', 'none')
    })
  })

  for (const mode of MODES) {
    test(`el Discord y el Ko-fi van rellenos de su color, en Amakna ${mode}`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await open(page)
      const footer = page.getByRole('contentinfo')
      const paint = (selector: string) =>
        footer.locator(selector).evaluate((el) => {
          const { backgroundColor, color } = getComputedStyle(el)
          return { backgroundColor, color, icon: getComputedStyle(el.querySelector('svg')!).color }
        })
      /** Un color del tema, resuelto dentro del pie. */
      const token = (name: string) =>
        footer.evaluate((el, value) => {
          const probe = document.createElement('i')
          probe.style.color = `var(${value})`
          el.append(probe)
          const out = getComputedStyle(probe).color
          probe.remove()
          return out
        }, name)
      for (const brand of ['discord', 'kofi']) {
        const ink = await token(`--color-${brand}-ink`)
        expect(await paint(`.ft-btn--${brand}`)).toEqual({
          backgroundColor: await token(`--color-${brand}`),
          color: ink,
          icon: ink,
        })
      }
    })
  }

  test('ningún icono del juego se pinta más grande que su archivo', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    for (const key of ['misiones', 'dofus', 'checklists', 'comunidad']) {
      await page.locator(`.np[aria-controls="menu-${key}"]`).click()
      const panel = page.locator(`#menu-${key}`)
      for (const img of await panel.locator('img').all()) {
        await expect
          .poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
          .toBeGreaterThan(0)
      }
      const sizes = await panel
        .locator('img')
        .evaluateAll((imgs) =>
          (imgs as HTMLImageElement[]).map((img) => [img.clientWidth, img.naturalWidth, img.src]),
        )
      for (const [drawn, natural, src] of sizes) {
        expect(drawn as number, src as string).toBeLessThanOrEqual(natural as number)
      }
      await page.keyboard.press('Escape')
    }
  })

  test('la imagen de Torre carga', async ({ page }) => {
    await open(page)
    const face = page.locator('footer img.ft-torre__face')
    await face.scrollIntoViewIfNeeded()
    await expect
      .poll(() => face.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0)
  })
})

test.describe('volver arriba', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  /** Va al pie sin animación y apunta cada posición del scroll desde ahí. */
  async function fromFooter(page: Page) {
    await open(page)
    const up = page.getByRole('link', { name: 'Volver arriba' })
    await up.evaluate((link) => link.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500)
    await up.focus()
    // Se graba cuando el scroll ya no se mueve: el foco y el anclaje del scroll (iconos que
    // cargan arriba) pueden moverlo un poco antes de pulsar, y eso no es la subida.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const before = scrollY
          await new Promise((resolve) => setTimeout(resolve, 150))
          return scrollY === before
        }),
      )
      .toBe(true)
    await page.evaluate(() => {
      const w = window as unknown as { positions: number[] }
      w.positions = []
      addEventListener('scroll', () => w.positions.push(scrollY))
    })
    return up
  }

  const positions = (page: Page) =>
    page.evaluate(() => (window as unknown as { positions: number[] }).positions)

  test('sube con desplazamiento suave y el teclado sigue desde arriba', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await fromFooter(page)
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    // Suave: pasa por posiciones intermedias antes de llegar arriba.
    expect((await positions(page)).filter((y) => y > 0).length).toBeGreaterThan(1)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused()
  })

  test('con movimiento reducido, salta arriba sin animación', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await fromFooter(page)
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    expect((await positions(page)).filter((y) => y > 0)).toEqual([])
  })

  // El paso queda debajo de la cabecera de 64px y en la parte alta de la pantalla (su
  // scroll-margin-top y el scroll-padding-top de html se suman).
  test('un enlace a un paso lo deja debajo de la cabecera', async ({ page }) => {
    await page.goto(`${url}#paso-2`)
    const top = (id: string) =>
      page.locator(`#${id}`).evaluate((step) => step.getBoundingClientRect().top)
    await expect.poll(() => top('paso-2')).toBeLessThanOrEqual(200)
    expect(await top('paso-2')).toBeGreaterThanOrEqual(64)

    // El desplazamiento al paso 2 es suave: el salto al 3 se pide cuando ya terminó; con
    // el primero aún en marcha, Chromium puede quedarse con él.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const before = scrollY
          await new Promise((resolve) => setTimeout(resolve, 150))
          return scrollY === before
        }),
      )
      .toBe(true)
    await page.evaluate(() => {
      location.hash = '#paso-3'
    })
    await expect.poll(() => top('paso-3')).toBeLessThanOrEqual(200)
    expect(await top('paso-3')).toBeGreaterThanOrEqual(64)
  })
})
