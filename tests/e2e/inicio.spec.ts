import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { computedContrast } from './colors.ts'
import { expectFilledButton } from './filled-button.ts'
import { openHome, wakeHome } from './fixtures/portada.ts'
import { seedChecklists } from './seed/checklists.ts'
import { seedGuide, sharedDungeonGuide } from './seed/guides.ts'
import { seedPages } from './seed/pages.ts'

// La portada (DESIGN.md, Layout: Home) y su búsqueda de misiones, un combobox con lista
// (SEARCH-SPEC de inicio v9). Las guías publicadas de la semilla son «Seis pies bajo tierra» y
// «Esto hace aguas»: «es» encuentra las dos, primero la que empieza así.

const INDEX = '/api/search/guides'
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const field = (page: Page) => page.getByRole('combobox', { name: '¿Qué misión estás haciendo?' })
const list = (page: Page) => page.getByRole('listbox', { name: 'Resultados' })
const shown = (page: Page) => page.locator('.cbx__st')

async function axe(page: Page) {
  // El panel de resultados entra con un fundido: axe mide los colores ya quietos.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  const results = await new AxeBuilder({ page }).include('.hero').withTags(WCAG).analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
}

test.describe('portada', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('el hero: qué es, la frase y la pregunta de Torre', async ({ page }) => {
    await openHome(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Guías de Dofus en español Torrente Arcano',
    )
    await expect(field(page)).toBeVisible()
    await expect(field(page)).toHaveAttribute('aria-expanded', 'false')
    // El templo de detrás carga en AVIF y con prioridad alta.
    const temple = page.locator('.deal__map')
    await expect(temple).toHaveAttribute('fetchpriority', 'high')
    await expect
      .poll(() => temple.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toMatch(/templo-(\d+|movil)\.avif$/)
  })

  test('«Muy leídas ahora»: la carta de una misión publicada lleva a su guía', async ({ page }) => {
    await openHome(page)
    const cards = page.getByRole('navigation', { name: 'Muy leídas ahora' })
    await expect(cards.getByRole('link')).toHaveText([`${sharedDungeonGuide.title} Astrub`])
    await cards.getByRole('link').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(sharedDungeonGuide.title)
  })

  // axe no mide estos textos: la carta va girada y con el marco encima.
  for (const mode of ['dark', 'light']) {
    test(`«Muy leídas ahora»: el título y la zona se leen sobre la carta en ${mode}`, async ({
      page,
    }) => {
      await page.context().addCookies([{ name: 'ta-mode', value: mode, url: 'http://localhost' }])
      await openHome(page)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      const { paper, inks } = await page
        .locator('.ask-rec__face')
        .first()
        .evaluate((face) => ({
          paper: getComputedStyle(face).backgroundColor,
          inks: [...face.querySelectorAll('b, small')].map((node) => getComputedStyle(node).color),
        }))
      expect(inks).toHaveLength(2)
      for (const ink of inks) {
        expect(computedContrast(ink, paper), `${ink} sobre ${paper}`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }

  test('las cartas: el botón baja a la mesa y cada una lleva a su sección', async ({ page }) => {
    await openHome(page)
    const cards = page.getByRole('navigation', { name: '¿Por dónde empiezas?' })
    await expect(cards.getByRole('link')).toHaveText([/Checklists/, /Juegos/, /Todas las guías/])
    await page.getByRole('link', { name: 'Mira todo lo que hay' }).click()
    await expect(page.getByRole('heading', { name: '¿Por dónde empiezas?' })).toBeInViewport()
    await expect(cards.getByRole('link', { name: /Juegos/ })).toBeInViewport({ ratio: 1 })
    await cards.getByRole('link', { name: /Todas las guías/ }).click()
    await expect(page.getByRole('heading', { name: 'Todas las guías' }).first()).toBeInViewport()
  })

  test('«Buscar» es el botón relleno, en mayúsculas y del alto del dibujo de la carta', async ({
    page,
  }) => {
    await openHome(page)
    const go = page.locator('.ask__go')
    await expect(go).toHaveCSS('text-transform', 'uppercase')
    const art = (await page.locator('.ask__icon').boundingBox())!
    expect((await go.boundingBox())!.height).toBeCloseTo(art.height)
    await expectFilledButton(go, { radius: 0.5 })
  })

  test('no pide el índice al cargar, sino al enfocar el campo', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes(INDEX)) requests.push(request.url())
    })
    await openHome(page)
    expect(requests).toHaveLength(0)
    await field(page).focus()
    await expect.poll(() => requests.length).toBe(1)
    // El diálogo de la cabecera usa la misma petición.
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    await page.keyboard.type('seis')
    await expect(dialog.getByRole('status')).toHaveText('1 misión')
    expect(requests).toHaveLength(1)
  })

  test('con una letra pide otra; desde dos, lista las misiones resaltadas', async ({ page }) => {
    await openHome(page)
    await field(page).fill('s')
    await expect(shown(page)).toHaveText('Escribe una letra más para buscar.')
    await expect(list(page)).toBeHidden()
    await field(page).fill('es')
    // También las checklists y las páginas que lo llevan dentro (Emotes, la política de cookies y
    // «Familiares para empezar», el tutorial de la tabla), la sección «Misiones» y Novedades; las
    // misiones van primero.
    await expect(shown(page)).toHaveText('2 misiones · 1 checklist · 5 páginas')
    const options = list(page).getByRole('group', { name: 'Misiones' }).getByRole('option')
    await expect(options).toHaveCount(2)
    await expect(options.nth(0)).toContainText('Esto hace aguas')
    await expect(options.nth(0).locator('mark')).toHaveText(['Es'])
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true')
    // El lector de pantalla lo oye en la región de estado, cuando se deja de escribir.
    await expect(page.locator('.ask [role="status"]')).toHaveText(
      '2 misiones · 1 checklist · 5 páginas',
    )
    await field(page).fill('zzzz')
    await expect(shown(page)).toHaveText('No encontramos nada con «zzzz». Prueba con otra palabra.')
  })

  test('abrir el panel, escribir y no encontrar nada no mueve la página', async ({ page }) => {
    await openHome(page)
    const tops = () =>
      page.evaluate(() =>
        ['.deal', 'h1', 'footer'].map(
          (s) => document.querySelector(s)!.getBoundingClientRect().top,
        ),
      )
    const before = await tops()
    await field(page).click()
    await page.keyboard.type('s')
    expect(await tops()).toEqual(before)
    await page.keyboard.type('esto')
    await expect(shown(page)).not.toHaveText('Escribe una letra más para buscar.')
    expect(await tops()).toEqual(before)
  })

  test('↓↓ e Intro abren la segunda; Intro sin elegir abre la primera', async ({ page }) => {
    // El reloj en la mano: la lista se ordena 90 ms después de la última tecla y entonces
    // suelta la opción activa, que apuntaba a la lista de antes. Con la máquina cargada, las
    // flechas llegaban antes de ese momento y se perdían. Primero se ordena; luego, las flechas.
    await page.clock.install()
    await openHome(page)
    await field(page).fill('es')
    await expect(
      list(page).getByRole('group', { name: 'Misiones' }).getByRole('option'),
    ).toHaveCount(2)
    await page.clock.runFor(200)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const second = list(page).getByRole('option').nth(1)
    await expect(second).toHaveAttribute('aria-selected', 'true')
    await expect(field(page)).toHaveAttribute(
      'aria-activedescendant',
      (await second.getAttribute('id'))!,
    )
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/${seedGuide.slug}$`))

    await openHome(page)
    await field(page).fill('es')
    await expect(
      list(page).getByRole('group', { name: 'Misiones' }).getByRole('option'),
    ).toHaveCount(2)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/${seedGuide.prerequisite.slug}$`))
  })

  test('las flechas pulsadas mientras se ordena lo escrito recorren la lista nueva', async ({
    page,
  }) => {
    // Un índice propio y el reloj en la mano: las flechas llegan dentro de los 90 ms de espera.
    await page.route(`**${INDEX}`, (route) =>
      route.fulfill({
        json: {
          guides: [
            ['Ab cd', 'ab-cd', null, 1],
            ['Ab ef', 'ab-ef', null, 1],
            ['Ab gh', 'ab-gh', null, 1],
          ],
        },
      }),
    )
    await page.clock.install()
    await openHome(page)
    await field(page).fill('ab')
    await expect(list(page).getByRole('option')).toHaveCount(3)
    await page.clock.runFor(200)
    // «ab e» deja una sola: ↓↓ la eligen a ella, nunca una opción de la lista de antes.
    await field(page).fill('ab e')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.clock.runFor(200)
    const only = list(page).getByRole('option')
    await expect(only).toHaveText([/^Ab ef/])
    await expect(only).toHaveAttribute('aria-selected', 'true')
    await expect(field(page)).toHaveAttribute(
      'aria-activedescendant',
      (await only.getAttribute('id'))!,
    )
  })

  test('durante la espera, Intro abre la primera de lo escrito y las flechas van a la lista nueva', async ({
    page,
  }) => {
    // Un índice con dos títulos que cambian de orden según lo buscado, y el reloj en la mano
    // para que las teclas lleguen dentro de los 90 ms de espera.
    await page.route(`**${INDEX}`, (route) =>
      route.fulfill({
        json: {
          guides: [
            ['Ab cd', 'ab-cd', null, 1],
            ['Cd ab', 'cd-ab', null, 1],
          ],
        },
      }),
    )
    await page.clock.install()
    await openHome(page)
    await field(page).fill('ab')
    await page.clock.runFor(200)
    await expect(list(page).getByRole('option').first()).toContainText('Ab cd')
    // Antes de que se ordene «cd», Intro abre la primera de «cd», no la de «ab».
    await field(page).fill('cd')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/cd-ab$/)

    // Y dos flechas recorren la lista de «cd» (Cd ab, Ab cd): la segunda es Ab cd.
    await openHome(page)
    await field(page).fill('ab')
    await page.clock.runFor(200)
    await expect(list(page).getByRole('option').first()).toContainText('Ab cd')
    await field(page).fill('cd')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/ab-cd$/)
  })

  test('Esc cierra, otro Esc borra; un clic fuera cierra', async ({ page }) => {
    await openHome(page)
    await field(page).fill('es')
    await expect(list(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(list(page)).toBeHidden()
    await expect(field(page)).toHaveValue('es')
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveValue('')

    await field(page).fill('es')
    await expect(list(page)).toBeVisible()
    await page.locator('.hero__lead').click()
    await expect(list(page)).toBeHidden()
    // Al volver al campo con texto, se abre otra vez.
    await field(page).focus()
    await expect(list(page)).toBeVisible()
  })

  test('un clic en una misión la abre', async ({ page }) => {
    await openHome(page)
    await field(page).fill('seis')
    await list(page)
      .getByRole('option', { name: /Seis pies bajo tierra/ })
      .click()
    await expect(page).toHaveURL(new RegExp(`/${seedGuide.slug}$`))
  })

  test('si el índice no carga, lo dice y el siguiente foco lo reintenta', async ({ page }) => {
    await page.route(`**${INDEX}`, (route) => route.abort())
    await openHome(page)
    await field(page).fill('seis')
    await expect(shown(page)).toHaveText('No se pudieron cargar las misiones. Vuelve a intentarlo.')
    await page.unroute(`**${INDEX}`)
    await page.locator('h1').click()
    await field(page).focus()
    await expect(shown(page)).toHaveText('1 misión')
  })

  // El buscador de la cabecera se ve siempre, también con el campo del hero a la vista.
  for (const width of [600, 900, 1280, 1440, 2000]) {
    test(`a ${width}px, con el campo a la vista, el buscador de la cabecera sigue ahí`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await openHome(page)
      await page.locator('.ask__bar').evaluate((bar) => bar.scrollIntoView({ block: 'center' }))
      await expect(page.locator('.ask__bar')).toBeInViewport()
      const search = page.locator('.site-hdr .spill')
      await expect(search).toBeVisible()
      await expect(search).toHaveCSS('opacity', '1')
      await expect(search).toHaveCSS('visibility', 'visible')
      await search.click()
      await expect(page.getByRole('dialog', { name: 'Buscar en el sitio' })).toBeVisible()
    })
  }

  test('pasa axe (WCAG 2.2 AA) cerrado, con la pista, cargando, con resultados y sin ellos', async ({
    page,
  }) => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(`**${INDEX}`, async (route) => {
      await held
      await route.continue()
    })
    for (const mode of ['dark', 'light']) {
      await openHome(page)
      if (mode === 'light') {
        // El interruptor está dentro de «Apariencia»: se abre, se cambia el modo y se cierra.
        await page.getByRole('button', { name: /^Apariencia: / }).click()
        await page.getByRole('switch', { name: 'Modo claro' }).click()
        await page.keyboard.press('Escape')
      }
      expect(await axe(page)).toEqual([])
      await field(page).fill('s')
      expect(await axe(page)).toEqual([])
      await field(page).fill('seis')
      if (mode === 'dark') {
        await expect(shown(page)).toHaveText('Cargando las misiones…')
        expect(await axe(page)).toEqual([])
        release()
      }
      await expect(shown(page)).toHaveText('1 misión')
      expect(await axe(page)).toEqual([])
      // Con misiones y logros, cada grupo lleva su título.
      await field(page).fill('hace')
      await expect(shown(page)).toHaveText('1 misión · 1 logro')
      expect(await axe(page)).toEqual([])
      await field(page).fill('zzzz')
      expect(await axe(page)).toEqual([])
    }
  })

  test('encuentra los logros publicados, en su grupo, y las flechas los recorren', async ({
    page,
  }) => {
    await page.clock.install()
    await openHome(page)
    await field(page).fill('hace')
    await expect(shown(page)).toHaveText('1 misión · 1 logro')
    const groups = list(page).getByRole('group')
    await expect(groups).toHaveCount(2)
    await expect(list(page).getByRole('group', { name: 'Misiones' })).toContainText(
      'Esto hace aguas',
    )
    const logros = list(page).getByRole('group', { name: 'Logros' })
    await expect(logros.getByRole('option')).toHaveText(/La ocasión hace al ladrón/)
    await expect(logros.getByRole('option')).toContainText('Astrub · 3 misiones')
    // Lo que está En preparación no se busca.
    await field(page).fill('biblioteca')
    await expect(shown(page)).toHaveText(/^No encontramos nada con «biblioteca»/)
    // Las flechas pasan de un grupo al otro; Intro abre la página del logro. Antes, se deja
    // ordenar lo escrito (90 ms), como en «↓↓ e Intro abren la segunda».
    await field(page).fill('hace')
    await expect(groups).toHaveCount(2)
    await page.clock.runFor(200)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(logros.getByRole('option')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/la-ocasion-hace-al-ladron$/)
  })
})

test.describe('portada: todo el contenido y el teclado', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('encuentra también las guías de Dofus, las checklists y las páginas', async ({ page }) => {
    await openHome(page)
    await field(page).fill('emotes')
    await expect(shown(page)).toHaveText('1 página')
    await expect(list(page).getByRole('option')).toHaveText(['Emotes'])
    await field(page).fill('nebuloso')
    await expect(shown(page)).toHaveText('1 checklist')
    await field(page).fill('dofus ocre')
    await expect(shown(page)).toHaveText('1 Dofus')
    await expect(list(page).getByRole('option')).toHaveText(['Dofus Ocre'])
    // Lo que está En preparación no se busca.
    await field(page).fill('jyfus')
    await expect(shown(page)).toHaveText(/^No encontramos nada con «jyfus»/)
    // Intro abre la página.
    await field(page).fill('emotes')
    await expect(list(page).getByRole('option')).toHaveText(['Emotes'])
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/${seedPages.emotes.slug}$`))
  })

  test('una flecha pulsada antes de que se ordene lo escrito no se pierde', async ({ page }) => {
    await page.clock.install()
    await openHome(page)
    await field(page).fill('seis')
    await expect(shown(page)).toHaveText('1 misión')
    await page.clock.runFor(200)
    // Escribir y pulsar ↓ en menos de 90 ms: la flecha va a la lista nueva y se queda.
    await field(page).fill('esto')
    await page.keyboard.press('ArrowDown')
    await page.clock.runFor(200)
    const first = list(page).getByRole('option').first()
    await expect(first).toContainText('Esto hace aguas')
    await expect(first).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/esto-hace-aguas$`))
  })
})

test.describe('portada con movimiento reducido', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

  test('Torre no se mueve al enfocar el campo', async ({ page }) => {
    await openHome(page)
    await field(page).focus()
    await expect(page.locator('.ask__torre img')).toHaveCSS('transform', 'none')
  })
})

test.describe('portada en el móvil', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

  test('el campo sube bajo la cabecera y el panel cabe en lo visible', async ({ page }) => {
    await openHome(page)
    await field(page).click()
    await page.keyboard.type('es')
    await expect(list(page)).toBeVisible()
    const header = (await page.locator('[data-site-header]').boundingBox())!
    await expect
      .poll(async () => (await page.locator('.ask__bar').boundingBox())!.y)
      .toBeLessThan(header.y + header.height + 24)
    const panel = (await page.locator('.cbx').boundingBox())!
    const viewport = await page.evaluate(() => window.visualViewport!.height)
    expect(panel.y + panel.height).toBeLessThanOrEqual(viewport)
    // Ocupa el ancho del campo, dentro de los márgenes.
    expect(panel.x).toBeGreaterThanOrEqual(16)
    expect(panel.x + panel.width).toBeLessThanOrEqual(390 - 16)
  })

  test('no hay desbordamiento horizontal', async ({ page }) => {
    await openHome(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })

  test('del templo solo se descarga el dibujo del móvil', async ({ page }) => {
    const temples: string[] = []
    page.on('request', (request) => {
      const name = /templo-[^/]+\.avif$/.exec(request.url())
      if (name) temples.push(name[0])
    })
    await openHome(page)
    await page.waitForLoadState('networkidle')
    expect([...new Set(temples)]).toEqual(['templo-movil.avif'])
  })

  test('con el panel abierto, un velo cubre la página bajo el campo', async ({ page }) => {
    await openHome(page)
    const veil = () =>
      page.locator('.ask__field').evaluate((el) => getComputedStyle(el, '::before').opacity)
    expect(await veil()).toBe('0')
    await field(page).click()
    await page.keyboard.type('es')
    await expect(list(page)).toBeVisible()
    await expect.poll(veil).toBe('1')
  })
})

for (const width of [320, 390, 1024])
  test(`a ${width}px el texto de ayuda del buscador cabe entero`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    // Con las fuentes ya puestas: el ancho del botón y el del texto dependen de ellas.
    await page.evaluate(() => document.fonts.ready)
    const [text, room] = await page.locator('.ask__in').evaluate((input: HTMLInputElement) => {
      const s = getComputedStyle(input)
      const canvas = document.createElement('canvas').getContext('2d')!
      canvas.font = `500 ${s.fontSize} ${s.fontFamily}`
      return [canvas.measureText(input.placeholder).width, input.clientWidth]
    })
    expect(text).toBeLessThanOrEqual(room)
  })

test.describe('portada: las secciones', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('las checklists: cada personaje abre su hoja, con el ratón y con el teclado', async ({
    page,
  }) => {
    await openHome(page)
    const section = page.getByRole('region', { name: 'Checklists' })
    const tabs = section.getByRole('tab')
    // Solo las publicadas del reparto, en su orden (src/components/home/lineup/cast.ts).
    await expect(tabs).toHaveText([
      'Rush de todos los Dofus',
      'Dofus de los Hielos',
      'Dofus Nebuloso',
    ])
    await expect(section.getByRole('tabpanel')).toHaveCount(1)
    // Arranca al acercarse: con las «Muy leídas ahora» en el hero, queda más abajo.
    await section.scrollIntoViewIfNeeded()
    await expect(section).toHaveAttribute('data-started', '')
    const hielos = section.getByRole('tabpanel', { name: 'Dofus de los Hielos' })
    await tabs.nth(1).click()
    await expect(hielos.getByRole('link', { name: 'Abrir la checklist' })).toHaveAttribute(
      'href',
      `/${seedChecklists.hielos.slug}`,
    )
    // Cada paso lleva al suyo dentro de la checklist.
    await expect(hielos.getByRole('listitem').first().getByRole('link')).toHaveAttribute(
      'href',
      `/${seedChecklists.hielos.slug}#paso-1`,
    )
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(2)).toBeFocused()
    await expect(section.getByRole('tabpanel', { name: 'Dofus Nebuloso' })).toBeVisible()
    await expect(hielos).toBeHidden()
    await expect(section.getByRole('link', { name: 'Ver todas las checklists' })).toHaveAttribute(
      'href',
      '/checklists',
    )
  })

  // Aquí las cuentas están apagadas: ni las herramientas de Premium, ni el tablero, ni Premium,
  // ni «Crea tu personaje». Con ellas, tests/e2e/cuentas-portada.spec.ts.
  test('sin cuentas, de las herramientas quedan los juegos', async ({ page }) => {
    await openHome(page)
    const section = page.getByRole('region', { name: 'Herramientas para jugar' })
    await expect(section.getByRole('tab')).toHaveText([/^Juegos/])
    await expect(section.getByRole('link', { name: 'Jugar' })).toHaveAttribute('href', '/juegos')
    await expect(page.getByRole('region', { name: 'Juega con Premium' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Crea tu personaje' })).toHaveCount(0)
  })

  test('todas las guías: el mapa baja a la zona, y su ficha lleva a todas sus guías', async ({
    page,
  }) => {
    await openHome(page)
    const section = page.getByRole('region', { name: 'Todas las guías' })
    await section.scrollIntoViewIfNeeded()
    await expect(section).toHaveAttribute('data-started', '')
    await section.getByRole('tab', { name: 'Astrub' }).click()
    const zone = section.getByRole('tabpanel', { name: 'Astrub' })
    await expect(zone.getByRole('link', { name: 'Todas sus guías' })).toHaveAttribute(
      'href',
      '/metalogros#astrub',
    )
    // La cámara baja a la zona: su mapa de cerca ya está pedido y pintado.
    const near = section.locator('.world__zone[data-of="astrub"]')
    await expect
      .poll(() => near.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0)
  })

  test('al señalar un punto de la guía, su parte se enmarca; los números no tapan texto', async ({
    page,
  }) => {
    await openHome(page)
    const ring = (n: number) =>
      page
        .locator(`.spec [data-part="${n}"]`)
        .evaluate((el) => getComputedStyle(el, '::after').opacity)
    await page.locator('[data-tour-step="3"]').scrollIntoViewIfNeeded()
    await expect(page.locator('[data-home="tour"]')).toHaveAttribute('data-started', '')
    await page.locator('[data-tour-step="3"]').hover()
    await expect.poll(() => ring(3)).toBe('1')
    // Los rectángulos de cada línea de texto de la guía, sin los números, contra los números.
    const overlaps = await page.evaluate(() => {
      const marks = [...document.querySelectorAll('.spec__mark')].map((m) =>
        m.getBoundingClientRect(),
      )
      const walker = document.createTreeWalker(
        document.querySelector('.spec__page')!,
        NodeFilter.SHOW_TEXT,
      )
      const lines: DOMRect[] = []
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim() || node.parentElement?.closest('.spec__mark')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        lines.push(...range.getClientRects())
      }
      return marks.filter((m) =>
        lines.some(
          (t) => m.left < t.right && m.right > t.left && m.top < t.bottom && m.bottom > t.top,
        ),
      ).length
    })
    expect(overlaps).toBe(0)
  })

  test('Torre: una invitación al Discord y, sin directo, un aviso pequeño', async ({ page }) => {
    await openHome(page)
    const section = page.getByRole('region', { name: 'Las guías son de Torre' })
    await expect(section.getByRole('link', { name: /Discord/ })).toHaveCount(1)
    await expect(section).toContainText('Ahora no está en directo.')
    await expect(page.getByRole('region', { name: 'Torre en directo' })).toHaveCount(0)
  })

  test('el pie de la portada no repite a Torre', async ({ page }) => {
    await openHome(page)
    await expect(page.locator('footer .ft-torre')).toBeHidden()
  })

  test('cada imagen de la portada carga', async ({ page }) => {
    await openHome(page)
    for (const img of await page.locator('main img').all()) {
      // La de una pestaña cerrada no se ve: se pide aquí, y también la que espera a su escena.
      await img.evaluate((node: HTMLImageElement) => {
        node.loading = 'eager'
        const { src, srcset } = node.dataset
        if (srcset) node.srcset = srcset
        if (src) node.src = src
      })
      await expect
        .poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
        .toBeGreaterThan(0)
    }
  })

  for (const mode of ['dark', 'light']) {
    test(`la página entera pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page }) => {
      // El modo, por la cookie: así axe no mide a mitad de la transición del interruptor.
      await page.context().addCookies([{ name: 'ta-mode', value: mode, url: 'http://localhost' }])
      await openHome(page)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      await wakeHome(page)
      const results = await new AxeBuilder({ page }).include('main').withTags(WCAG).analyze()
      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
})

for (const width of [390, 768, 1024, 1440, 2560]) {
  test(`a ${width}px ninguna sección se sale de la página`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await openHome(page)
    for (const section of await page.locator('main > section, .deal-rest > section').all()) {
      await section.scrollIntoViewIfNeeded()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, (await section.getAttribute('aria-labelledby')) ?? '').toBeLessThanOrEqual(0)
    }
  })
}

test.describe('portada sin JavaScript', () => {
  test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false })

  test('todo se lee: las hojas de cada checklist, las herramientas y las zonas', async ({
    page,
  }) => {
    await page.goto('/')
    for (const slug of [seedChecklists.hielos.slug, seedChecklists.nebuloso.slug]) {
      await expect(page.locator(`#clp-${slug} .home-btn`)).toBeVisible()
    }
    // Sin la columna de las pestañas, a todo lo ancho.
    expect((await page.locator('#tlp-games').boundingBox())!.width).toBeGreaterThan(400)
    await expect(page.locator('#wzp-astrub')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Una guía para cada misión' })).toBeVisible()
  })
})

// El hero no se mueve mientras llega el HTML. La cabecera bloquea el analizador hasta que
// cargan las hojas (su script de modo va detrás de ellas); luego Chrome analiza el resto y
// puede pintar con el hero a medias. Lo que va primero en el HTML tiene que ir primero en la
// página: con una imagen subida con `order`, ese primer pintado dejaba el texto arriba y bajaba
// 240 px al llegar (CLS 0,24 en una de cada tres ejecuciones de Lighthouse CI). Aquí se sirve la
// portada cortada justo antes del escenario, sin JavaScript, y lo que ya se ve tiene que estar
// donde queda con la página entera.
for (const viewport of [
  { width: 412, height: 823 },
  { width: 1440, height: 900 },
]) {
  test.describe(`portada a ${viewport.width} px, con el HTML a medias`, () => {
    test.use({ viewport, javaScriptEnabled: false })

    const heroBoxes = (page: Page) =>
      page.evaluate(async () => {
        await document.fonts.ready
        return Object.fromEntries(
          [...document.querySelectorAll('.hero__txt, .hero__txt > *')].map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect()
            return [el.className, { x, y, width, height }]
          }),
        )
      })

    test('lo que se pinta del hero ya está en su sitio', async ({ page }) => {
      const html = await (await page.request.get('/')).text()
      const stage = html.indexOf('<div id="escenario" class="deal"')
      // La espera va en el <head>: en el <body>, Chrome no la tiene en cuenta.
      expect(html.indexOf('<link rel="expect" href="#escenario"')).toBeLessThan(
        html.indexOf('<body'),
      )
      expect(html).toContain('<link rel="expect" href="#escenario" blocking="render"')
      expect(stage, 'el escenario va detrás del texto').toBeGreaterThan(
        html.indexOf('<div class="hero__txt"'),
      )
      const partial = html.slice(0, stage)

      await page.route('/', (route) => route.fulfill({ contentType: 'text/html', body: partial }))
      await page.goto('/')
      const early = await heroBoxes(page)
      expect(Object.keys(early).length).toBeGreaterThan(1)

      await page.unrouteAll()
      await page.goto('/')
      const full = await heroBoxes(page)
      for (const [name, box] of Object.entries(early)) {
        expect(box, name).toEqual(full[name])
      }
    })
  })
}

test('arriba del todo la barra deja ver el cielo del hero; al bajar o con una escena, toma su color', async ({
  page,
}) => {
  await page.goto('/')
  const bar = page.locator('[data-site-header]')
  const fill = () => bar.evaluate((el) => Number(getComputedStyle(el, '::before').opacity))
  // El hero empieza en lo alto de la página, bajo la barra.
  expect((await page.locator('.hero').boundingBox())!.y).toBe(0)
  await expect.poll(fill).toBe(0)

  await page.getByRole('button', { name: 'Dofus', exact: true }).click()
  await expect(page.locator('#menu-dofus')).toBeVisible()
  await expect.poll(fill).toBe(1)
  await page.keyboard.press('Escape')
  await expect.poll(fill).toBe(0)

  await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }))
  await expect.poll(fill).toBe(1)
})

test('con movimiento reducido la barra va siempre llena y el hero empieza debajo', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const bar = page.locator('[data-site-header]')
  expect(await bar.evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('1')
  const { y, height } = (await bar.boundingBox())!
  expect((await page.locator('.hero').boundingBox())!.y).toBe(y + height)
})

test('el cielo del hero es de noche o de día, según el modo', async ({ page }) => {
  await page.goto('/')
  const sky = () => page.locator('.hero').evaluate((el) => getComputedStyle(el).backgroundColor)
  const night = await sky()
  await page.evaluate(() => document.documentElement.setAttribute('data-mode', 'light'))
  await expect.poll(sky).not.toBe(night)
})
