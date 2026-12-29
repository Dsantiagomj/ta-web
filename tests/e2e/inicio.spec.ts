import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { expectFilledButton } from './filled-button.ts'
import { seedChecklists } from './seed/checklists.ts'
import { indexChecklists } from './seed/checklists-index.ts'
import { seedGuide } from './seed/guides.ts'
import { seedPages } from './seed/pages.ts'

// La portada (DESIGN.md, Layout: Home) y su búsqueda de misiones, un combobox con lista
// (SEARCH-SPEC de inicio v9). Las guías publicadas de la semilla son «Seis pies bajo tierra» y
// «Esto hace aguas»: «es» encuentra las dos, primero la que empieza así.

const INDEX = '/api/search/guides'
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function open(page: Page) {
  await page.goto('/')
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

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
    await open(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Guías de Dofus en español Torrente Arcano',
    )
    await expect(field(page)).toBeVisible()
    await expect(field(page)).toHaveAttribute('aria-expanded', 'false')
    // La isla carga en AVIF y con prioridad alta.
    const isle = page.locator('.hero__isle')
    await expect(isle).toHaveAttribute('fetchpriority', 'high')
    await expect
      .poll(() => isle.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toMatch(/krosmoz-\d+\.avif$/)
  })

  test('«Buscar» es el botón relleno, en mayúsculas y de 3rem de alto', async ({ page }) => {
    await open(page)
    const go = page.locator('.ask__go')
    await expect(go).toHaveCSS('text-transform', 'uppercase')
    const rem = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    )
    expect((await go.boundingBox())!.height / rem).toBeCloseTo(3)
    await expectFilledButton(go)
  })

  test('no pide el índice al cargar, sino al enfocar el campo', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes(INDEX)) requests.push(request.url())
    })
    await open(page)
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
    await open(page)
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
    await open(page)
    const tops = () =>
      page.evaluate(() =>
        ['.hero__art', 'h1', 'footer'].map(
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
    await open(page)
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

    await open(page)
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
    await open(page)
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
    await open(page)
    await field(page).fill('ab')
    await page.clock.runFor(200)
    await expect(list(page).getByRole('option').first()).toContainText('Ab cd')
    // Antes de que se ordene «cd», Intro abre la primera de «cd», no la de «ab».
    await field(page).fill('cd')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/cd-ab$/)

    // Y dos flechas recorren la lista de «cd» (Cd ab, Ab cd): la segunda es Ab cd.
    await open(page)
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
    await open(page)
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
    await open(page)
    await field(page).fill('seis')
    await list(page)
      .getByRole('option', { name: /Seis pies bajo tierra/ })
      .click()
    await expect(page).toHaveURL(new RegExp(`/${seedGuide.slug}$`))
  })

  test('si el índice no carga, lo dice y el siguiente foco lo reintenta', async ({ page }) => {
    await page.route(`**${INDEX}`, (route) => route.abort())
    await open(page)
    await field(page).fill('seis')
    await expect(shown(page)).toHaveText('No se pudieron cargar las misiones. Vuelve a intentarlo.')
    await page.unroute(`**${INDEX}`)
    await page.locator('h1').click()
    await field(page).focus()
    await expect(shown(page)).toHaveText('1 misión')
  })

  // El buscador de la cabecera se ve siempre, también con el campo del hero a la vista: la
  // píldora desde 768px y el botón con la lupa por debajo.
  for (const { width, button } of [
    { width: 1280, button: '.spill' },
    { width: 900, button: '.spill' },
    { width: 600, button: '.sbtn' },
    { width: 1440, button: '.spill' },
    { width: 2000, button: '.spill' },
  ]) {
    test(`a ${width}px, con el campo a la vista, el buscador de la cabecera sigue ahí`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page)
      await page.locator('.ask__bar').evaluate((bar) => bar.scrollIntoView({ block: 'center' }))
      await expect(page.locator('.ask__bar')).toBeInViewport()
      const search = page.locator(`.site-hdr ${button}`)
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
      await open(page)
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
    await open(page)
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
    await open(page)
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
    await open(page)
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
    await open(page)
    await field(page).focus()
    await expect(page.locator('.ask__torre img')).toHaveCSS('transform', 'none')
  })
})

test.describe('portada en el móvil', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

  test('el campo sube bajo la cabecera y el panel cabe en lo visible', async ({ page }) => {
    await open(page)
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
    await open(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })

  test('con el panel abierto, un velo cubre la página bajo el campo', async ({ page }) => {
    await open(page)
    const veil = () =>
      page.locator('.ask__field').evaluate((el) => getComputedStyle(el, '::before').opacity)
    expect(await veil()).toBe('0')
    await field(page).click()
    await page.keyboard.type('es')
    await expect(list(page)).toBeVisible()
    await expect.poll(veil).toBe('1')
  })
})

test('a 1024px el texto de ayuda del buscador cabe entero', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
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

  test('el cartel de las misiones cuenta las guías y sus logros', async ({ page }) => {
    await open(page)
    const banner = page.locator('.areas__big .area__d')
    await expect(banner).toHaveText(/^[1-9][\d\u202f]* misi(ón|ones) en [1-9][\d\u202f]* logros?\./)
    // Los miles con el espacio fino que no se parte, nunca con punto.
    expect(await banner.textContent()).not.toMatch(/\d\.\d{3}/)
  })

  test('cada tarjeta va adonde va el menú; Comunidad, a sus sitios', async ({ page }) => {
    await open(page)
    const section = page.getByRole('region', { name: 'Qué vas a encontrar' })
    // Clases y Mazmorras esperan a tener páginas. Aquí las cuentas están apagadas: ni el
    // planificador ni los sitios de Comunidad salen, solo el Discord de Torre.
    await expect(section.getByRole('heading', { level: 3 })).toHaveText([
      'Misiones y logros',
      'Guías de Dofus',
      'Checklists',
      'Juegos',
      'Comunidad',
    ])
    await expect(section).not.toContainText('Próximamente')
    const titles = section.getByRole('heading', { level: 3 }).getByRole('link')
    const footerLinks = page.getByRole('navigation', { name: 'Explorar' }).getByRole('link')
    const menu = await footerLinks.evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    const cards = await titles.evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    // El Almanax, Premium y «Novedades», que cierran Explorar, no tienen tarjeta.
    expect([...cards, '/almanax', '/premium', '/novedades']).toEqual(menu)
    // El enlace cubre la tarjeta: un clic en el arte la abre.
    await expect(titles.nth(1)).toHaveAccessibleDescription(/Lo que pide cada Dofus/)
    const discord = section.getByRole('link', { name: 'Discord (se abre en otra pestaña)' })
    await expect(discord).toHaveAttribute('target', '_blank')
  })

  test('al señalar un punto de la guía, su parte se enmarca; los números no tapan texto', async ({
    page,
  }) => {
    await open(page)
    const ring = (n: number) =>
      page
        .locator(`.spec [data-part="${n}"]`)
        .evaluate((el) => getComputedStyle(el, '::after').opacity)
    await page.locator('[data-tour-step="3"] h3').hover()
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

  test('las tres primeras checklists del menú, de su colección y sin cifras', async ({ page }) => {
    await open(page)
    const section = page.getByRole('region', { name: 'Checklists para ir a por tu Dofus' })
    // Las tres primeras del menú (loadChecklistNav, por orden y nombre): Silvestre (1), Almas
    // del Ocre y Dofus de los Hielos (2). La Publicada abre su página del sitio y las En
    // preparación con legacyHref abren Squarespace. Nebuloso y Jyfus van después: solo menú.
    await expect(section.getByRole('listitem')).toHaveCount(3)
    await expect(
      section.getByRole('link', { name: new RegExp(seedChecklists.silvestre.name) }),
    ).toHaveAttribute('href', seedChecklists.silvestre.legacyHref)
    await expect(
      section.getByRole('link', { name: new RegExp(indexChecklists.legacy.name) }),
    ).toHaveAttribute('href', indexChecklists.legacy.legacyHref)
    await expect(
      section.getByRole('link', { name: new RegExp(seedChecklists.hielos.name) }),
    ).toHaveAttribute('href', `/${seedChecklists.hielos.slug}`)
    await expect(section).not.toContainText(indexChecklists.published.name)
    await expect(section).not.toContainText(indexChecklists.preparing.name)
    await expect(section).not.toContainText(/\d+ (pasos|almas)/)
  })

  test('Torre: una invitación al Discord y, sin directo, un aviso pequeño', async ({ page }) => {
    await open(page)
    const section = page.getByRole('region', { name: 'Las guías son de Torre' })
    await expect(section.getByRole('link', { name: /Discord/ })).toHaveCount(1)
    await expect(section).toContainText('Ahora no está en directo.')
    await expect(page.getByRole('region', { name: 'Torre en directo' })).toHaveCount(0)
  })

  test('el pie de la portada no repite a Torre y sus tarjetas son compactas', async ({ page }) => {
    await open(page)
    const footer = page.locator('footer')
    await expect(footer.locator('.ft-torre')).toBeHidden()
    await expect(footer.getByText('Sigue a Torre')).toBeHidden()
    for (const card of await footer.locator('.ft-join, .ft-kofi').all()) {
      // 24rem: 384px a la raíz de 16px, 422,4px con la raíz al 110 % del escritorio.
      expect((await card.boundingBox())!.width).toBeLessThanOrEqual(24 * 17.6)
    }
  })

  test('cada imagen de la portada carga', async ({ page }) => {
    await open(page)
    for (const img of await page.locator('main img').all()) {
      await img.scrollIntoViewIfNeeded()
      await expect
        .poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
        .toBeGreaterThan(0)
    }
  })

  for (const mode of ['dark', 'light']) {
    test(`la página entera pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page }) => {
      // El modo, por la cookie: así axe no mide a mitad de la transición del interruptor.
      await page.context().addCookies([{ name: 'ta-mode', value: mode, url: 'http://localhost' }])
      await open(page)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      const results = await new AxeBuilder({ page }).include('main').withTags(WCAG).analyze()
      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
})

test.describe('portada en el móvil: las secciones', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('las tarjetas van de dos en dos con solo el título, y Comunidad en su fila', async ({
    page,
  }) => {
    await open(page)
    const cards = page.locator('.areas > li:not(.areas__big)')
    const boxes = await cards.evaluateAll((els) =>
      els.map((e) => {
        const { left, width } = e.getBoundingClientRect()
        return { left: Math.round(left), width: Math.round(width) }
      }),
    )
    expect(new Set(boxes.map((box) => box.left)).size).toBe(2)
    expect(boxes.at(-1)!.width).toBeGreaterThan(boxes[0]!.width * 2)
    // Su dibujo es apaisado: cuadrado llenaría la pantalla entera.
    const art = (await cards.last().locator('.area__art').boundingBox())!
    expect(art.width).toBeGreaterThan(art.height * 2)
    await expect(cards.first().locator('.area__d')).toBeHidden()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
})

// Qué tarjetas salen lo deciden «Navegación» (ocultar una sección, quitarle «Próximamente») y las
// cuentas (el planificador): sea cual sea el grupo, ninguna fila se queda con huecos.
for (const width of [390, 768, 1024, 1440]) {
  test(`a ${width}px las tarjetas de «Qué vas a encontrar» llenan sus filas, salgan las que salgan`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const gaps = await page.locator('.areas').evaluate((list) => {
      const names = [
        'misiones',
        'dofus',
        'checklists',
        'planificador',
        'juegos',
        'clases',
        'mazmorras',
        'comunidad',
      ]
      // Las que esta base no pinta (el planificador, Clases y Mazmorras) son copias de Juegos.
      const card = (name: string) => {
        const own = list.querySelector(`.area--${name}`)
        if (own) return own
        const copy = list.querySelector('.area--juegos')!.cloneNode(true) as Element
        copy.classList.replace('area--juegos', `area--${name}`)
        return copy
      }
      const cards = names.map(card)
      const found: string[] = []
      for (let mask = 1; mask < 2 ** cards.length; mask++) {
        list.replaceChildren(...cards.filter((_, i) => mask & (2 ** i)))
        const box = list.getBoundingClientRect()
        const gap = parseFloat(getComputedStyle(list).columnGap)
        const rows = new Map<number, number>()
        for (const item of list.children) {
          const { top, width } = item.getBoundingClientRect()
          const row = Math.round(top)
          rows.set(row, (rows.get(row) ?? -gap) + width + gap)
        }
        if ([...rows.values()].some((filled) => Math.abs(filled - box.width) > 1)) {
          found.push(names.filter((_, i) => mask & (2 ** i)).join(', '))
        }
      }
      return found
    })
    expect(gaps).toEqual([])
  })
}

// El hero no se mueve mientras llega el HTML. La cabecera bloquea el analizador hasta que
// cargan las hojas (su script de modo va detrás de ellas); luego Chrome analiza el resto y
// puede pintar con el hero a medias. Si el texto iba antes que la isla en el HTML y la isla
// subía con `order`, ese primer pintado lo dejaba arriba y bajaba 240 px al llegar la isla
// (CLS 0,24 en una de cada tres ejecuciones de Lighthouse CI). Aquí se sirve la portada
// cortada justo antes del segundo hijo del hero, sin JavaScript, y lo que ya se ve tiene que
// estar donde queda con la página entera.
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
          [...document.querySelectorAll('.hero__in > *')].map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect()
            return [el.className, { x, y, width, height }]
          }),
        )
      })

    test('lo que se pinta del hero ya está en su sitio', async ({ page }) => {
      const html = await (await page.request.get('/')).text()
      const starts = ['<div class="hero__txt"', '<div class="hero__art"'].map((tag) =>
        html.indexOf(tag),
      )
      expect(Math.min(...starts), 'el hero tiene texto e isla').toBeGreaterThan(0)
      const partial = html.slice(0, Math.max(...starts))

      await page.route('/', (route) => route.fulfill({ contentType: 'text/html', body: partial }))
      await page.goto('/')
      const early = await heroBoxes(page)
      expect(Object.keys(early)).toHaveLength(1)

      await page.unrouteAll()
      await page.goto('/')
      const full = await heroBoxes(page)
      for (const [name, box] of Object.entries(early)) {
        expect(box, name).toEqual(full[name])
      }
    })
  })
}

// Las checklists de la portada van en filas parejas: ninguna se queda sola en la última fila
// mientras haya otra fila con más de una (seis van tres y tres, no cinco y una).
for (const width of [390, 768, 1024, 1440]) {
  test(`a ${width}px las checklists de la portada no dejan una sola en la última fila`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const tops = await page
      .locator('.trio > li')
      .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)))
    const rows = [...new Set(tops)].map((top) => tops.filter((t) => t === top).length)
    if (rows.length > 1) expect(rows.at(-1), rows.join(' + ')).toBeGreaterThan(1)
    expect(Math.max(...rows) - Math.min(...rows), rows.join(' + ')).toBeLessThanOrEqual(1)
  })
}
