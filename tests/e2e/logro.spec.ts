import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { MODES } from '../../src/lib/theme/theme.ts'
import { expectImageLoaded } from './images.ts'
import { seedAchievement as logro } from './seed/achievements.ts'
import { outsidePrerequisite, seedGuide } from './seed/guides.ts'

// La página pública de un logro (docs/agents/design/achievements-dofus.md), sobre el logro que siembra
// scripts/seed-e2e.ts con las misiones de las guías de prueba.

const url = `/${logro.slug}`

test.describe('página de logro', () => {
  test('la cabecera: las migas, el título, lo que va antes y los dos botones', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)

    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: 'Metalogros' })).toHaveAttribute(
      'href',
      '/metalogros',
    )
    await expect(crumbs.getByRole('link', { name: logro.group.name })).toHaveAttribute(
      'href',
      '/metalogros#astrub',
    )
    // La página actual no está en las migas, sí en el JSON-LD.
    await expect(crumbs.getByText(logro.name)).toHaveCount(0)
    const jsonLd = JSON.parse((await crumbs.locator('script').textContent()) ?? '{}')
    expect(jsonLd.itemListElement.at(-1)).toMatchObject({ position: 3, name: logro.name })

    const top = page.locator('header.lo__top')
    await expect(top.getByRole('heading', { level: 1, name: logro.name })).toBeVisible()
    await expect(top.locator('.lo__meta')).toHaveText(logro.meta)
    // La previa de fuera del logro, sin guía: texto, no enlace.
    const before = top.locator('.lo__before')
    await expect(before).toContainText(outsidePrerequisite.title)
    await expect(before.getByRole('link')).toHaveCount(0)
    // «Empezar» abre la primera guía; «Lo que necesitas» baja a su lista.
    await expect(top.getByRole('link', { name: 'Empezar' })).toHaveAttribute(
      'href',
      logro.quests[0]!.href!,
    )
    await top.getByRole('link', { name: 'Lo que necesitas' }).click()
    await expect(page).toHaveURL(/#necesitas$/)
    await expect(page.getByRole('region', { name: 'Necesitarás' })).toBeInViewport()
    // En el mapa, quien da la única misión que tiene posición; su número baja a la fila.
    await expect(top.locator('.lo-pin__name')).toHaveText('Hupe Esse')
    await top.locator('.lo-pin__n').click()
    await expect(page.locator('.lo-quest').nth(1)).toBeInViewport()
  })

  test('al abrir una misión, su título, quien la da y el mapa viajan a su guía', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    // Lo que se mueve en la transición con la que entra cada página.
    await page.addInitScript(() => {
      addEventListener('pagereveal', async (event) => {
        await (event as PageRevealEvent).viewTransition?.ready
        const moving = document
          .getAnimations()
          .map(({ effect }) => (effect as KeyframeEffect).pseudoElement ?? '')
        sessionStorage.setItem('viaje', moving.join(' '))
      })
    })
    await page.goto(url)
    await page.locator('.lo-quest').nth(1).getByRole('link', { name: seedGuide.title }).click()
    await expect(page).toHaveURL(new RegExp(`/${seedGuide.slug}$`))
    for (const name of ['quest-title', 'quest-giver', 'quest-map']) {
      await expect
        .poll(() => page.evaluate(() => sessionStorage.getItem('viaje')))
        .toContain(`::view-transition-group(${name})`)
    }
  })

  test('en el escritorio, lo de Torre y las recompensas al lado de las misiones; en el móvil, el vídeo antes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const part = (name: string) => page.getByRole('region', { name, exact: true })
    const [quests, notes, rewards, needs] = [
      part('Las misiones'),
      part('La guía en vídeo'),
      part('Recompensas'),
      part('Necesitarás'),
    ]
    await expect(rewards.getByText(`${logro.reward.xp} XP`)).toBeVisible()
    await expect(rewards.getByText(`${logro.reward.kamas} kamas`)).toBeVisible()
    const box = async (locator: typeof needs) => (await locator.boundingBox())!
    const fits = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        page.viewportSize()!.width,
      )
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height })
      const [list, video, reward, all] = await Promise.all([quests, notes, rewards, needs].map(box))
      expect(video!.x).toBeGreaterThanOrEqual(list!.x + list!.width)
      expect(Math.abs(video!.y - list!.y)).toBeLessThan(2)
      expect(reward!.y).toBeGreaterThanOrEqual(video!.y + video!.height)
      expect(all!.width).toBeGreaterThan(list!.width)
      await fits()
    }
    await page.setViewportSize({ width: 390, height: 844 })
    const tops = await Promise.all(
      [page.locator('.lo__text'), page.locator('.lo__map'), notes, quests, rewards, needs].map(
        async (one) => (await box(one)).y,
      ),
    )
    expect(tops).toEqual([...tops].sort((a, b) => a - b))
    for (const width of [768, 390, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await fits()
    }
  })

  test('Necesitarás: todo junto por grupos, o misión por misión, también sin JavaScript', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(url)
    const needs = page.getByRole('region', { name: 'Necesitarás' })
    const group = (name: string) =>
      needs.locator('.lo-need').filter({ has: page.getByRole('heading', { name, exact: true }) })
    await expect(needs.getByRole('heading', { level: 3 })).toHaveText([
      'Objetos',
      'Combates y mazmorras',
      'Además',
    ])
    for (const { name, quantity } of seedGuide.needsItems) {
      await expect(group('Objetos')).toContainText(`${quantity} × ${name}`)
    }
    await expect(group('Objetos')).toContainText('1 × Pico de tofu')
    // Los diez de Ocre de ámbar: los de la guía previa y los de la sembrada, en ese orden.
    const tasks = group('Combates y mazmorras').getByRole('listitem')
    await expect(tasks).toHaveText([
      '6 × Combates solitarios',
      '1 × Mazmorra de Grunob',
      '2 × Combate realizable en grupo',
      '1 × Combate de oleadas realizable en grupo',
      '1 × Mazmorra Kodámade',
      '1 × Combate táctico solitario',
      '1 × Combate solitario',
      '1 × Combate (solo)',
      '1 × Mazmorra Kumijo',
      'Mazmorras nivel 200',
    ])
    const task = (label: string) => tasks.filter({ hasText: label })
    await expect(task('Combate (solo)').locator('img')).toHaveAttribute(
      'src',
      '/img/game/combate.webp',
    )
    // La mazmorra casada con su jefe, importado a Media; la que no nombra ninguna, el icono
    // genérico de mazmorra.
    await expect(task('Mazmorra Kumijo').locator('img')).toHaveAttribute(
      'src',
      /\/api\/media\/file\//,
    )
    await expect(task('Mazmorras nivel 200').locator('img')).toHaveAttribute(
      'src',
      '/img/game/jefes/crunchidor.webp',
    )
    // Lo que no es objeto ni combate sale tal cual: nada de lo que Torre escribe se pierde.
    await expect(group('Además').getByRole('listitem')).toHaveText([
      'Hechizo Captura de almas',
      /^12 × Delicia de los kitsus \(un consumible/,
    ])

    // Misión por misión: el título de cada una abre su guía.
    await needs.getByRole('radio', { name: 'Por misión' }).check()
    await expect(group('Objetos')).toBeHidden()
    const first = logro.quests[0]!
    await expect(needs.getByRole('link', { name: first.title })).toHaveAttribute(
      'href',
      first.href!,
    )
    await needs.getByRole('radio', { name: 'Por misión' }).press('ArrowLeft')
    await expect(group('Objetos')).toBeVisible()
    await context.close()
  })

  test('el nombre que se copia no mueve nada al cargar la isla', async ({ browser, baseURL }) => {
    // Sin JavaScript el icono de copiar no se pinta: cuando la isla convierte el nombre en botón,
    // las filas de objetos miden lo mismo.
    const boxes = async (javaScriptEnabled: boolean) => {
      const context = await browser.newContext({
        baseURL,
        javaScriptEnabled,
        viewport: { width: 1440, height: 900 },
      })
      const page = await context.newPage()
      await page.goto(url)
      const rows = page.locator('[data-view="junto"] .copyhost')
      if (javaScriptEnabled) {
        const { name } = seedGuide.needsItems[0]!
        await expect(rows.getByRole('button', { name: `Copiar ${name}` })).toBeVisible()
      }
      const sizes = await rows.evaluateAll((all) =>
        all.map((row) => {
          const box = row.getBoundingClientRect()
          return [Math.round(box.y), Math.round(box.height)]
        }),
      )
      await context.close()
      return sizes
    }
    const still = await boxes(false)
    expect(still.length).toBeGreaterThan(0)
    expect(await boxes(true)).toEqual(still)
  })

  test('las misiones en orden: las de guía publicada abren la guía; la del borrador, no', async ({
    page,
  }) => {
    await page.goto(url)
    const rows = page.getByRole('region', { name: 'Las misiones' }).getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.locator('.lo-quest__n')).toHaveText(['1', '2', '3'])
    for (const [index, quest] of logro.quests.entries()) {
      const row = rows.nth(index)
      await expect(row.getByText(quest.kicker)).toBeVisible()
      if (quest.href) {
        await expect(row.getByRole('link', { name: quest.title })).toHaveAttribute(
          'href',
          quest.href,
        )
      } else {
        await expect(row.getByText(quest.title)).toBeVisible()
        await expect(row.getByRole('link')).toHaveCount(0)
      }
    }
    // Toda la fila abre la guía, también su número.
    await rows.nth(1).click({ position: { x: 20, y: 20 } })
    await expect(page).toHaveURL(/\/seis-pies-bajo-tierra$/)
  })

  test('Cuenta para, al lado; al final, los logros de su metalogro', async ({ page }) => {
    await page.goto(url)
    const counts = page.getByRole('region', { name: 'Cuenta para' })
    await expect(counts.getByText(logro.countsFor.name)).toBeVisible()
    const chain = page.getByRole('navigation', { name: `Los logros de ${logro.group.name}` })
    await expect(chain.getByRole('link', { name: logro.previous.name })).toHaveAttribute(
      'href',
      `/${logro.previous.slug}`,
    )
    await expect(chain.locator('[aria-current]')).toContainText(logro.name)
    // El siguiente está En preparación: no sale hasta que se publique.
    await expect(chain.getByText(logro.next.name)).toHaveCount(0)

    // El anterior lleva a este.
    await page.goto(`/${logro.previous.slug}`)
    const next = page.getByRole('link', { name: new RegExp(`Siguiente logro.*${logro.name}`) })
    await expect(next).toHaveAttribute('href', url)
  })

  test('el vídeo de Torre, lo primero al lado de las misiones y en fachada', async ({ page }) => {
    // Nada de YouTube hasta pulsar: ni iframe, ni script, ni la miniatura de i.ytimg.com.
    const external: string[] = []
    page.on('request', (request) => {
      if (/youtube|ytimg/.test(new URL(request.url()).hostname)) external.push(request.url())
    })
    await page.route(/youtube-nocookie\.com/, (route) => route.abort())
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)

    const notes = page.getByRole('region', { name: 'La guía en vídeo' })
    const video = notes.getByRole('link', { name: `Ver el vídeo: ${logro.video.title}` })
    await expect(video).toHaveAttribute('href', logro.video.url)
    // Lo que escribió, debajo: la entrada y el cierre enteros.
    const y = async (locator: typeof video) => (await locator.boundingBox())!.y
    const at = await y(video)
    for (const text of [logro.outro.before, logro.outro.after, logro.intro]) {
      expect(await y(notes.getByText(text))).toBeGreaterThan(at)
    }
    // La portada es nuestra (Media).
    const poster = video.locator('img')
    await expect(poster).toHaveAttribute('src', /\/api\/media\/file\//)
    await expect(page.locator('figcaption', { hasText: logro.video.title })).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
    await poster.scrollIntoViewIfNeeded()
    await expectImageLoaded(poster)
    expect(external).toEqual([])

    // Al pulsar, el reproductor de youtube-nocookie.com, con el título del vídeo.
    await video.click()
    const player = page.locator('iframe')
    await expect(player).toHaveAttribute(
      'src',
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/ovPAxnBdKYQ/,
    )
    await expect(player).toHaveAttribute('title', logro.video.title)
  })

  test('una mazmorra elegida a mano en la guía lleva el jefe de esa mazmorra', async ({ page }) => {
    await page.goto(url)
    const tasks = page
      .getByRole('region', { name: 'Necesitarás' })
      .locator('[data-view="junto"]')
      .getByRole('listitem')
    // «Mazmorra Kodámade» no casa sola con ninguna mazmorra de la semilla: Torre eligió la
    // Casa de los Espíritus, y la fila lleva la imagen de su jefe, no el icono genérico.
    const picked = tasks.filter({ hasText: 'Mazmorra Kodámade' }).locator('img')
    await expect(picked).toHaveAttribute('src', /\/api\/media\/file\//)
    // Sin elección y sin una mazmorra que case sola, el icono genérico.
    await expect(tasks.filter({ hasText: 'Mazmorra de Grunob' }).locator('img')).toHaveAttribute(
      'src',
      '/img/game/jefes/crunchidor.webp',
    )
  })

  test('un logro En preparación no tiene página', async ({ page }) => {
    const response = await page.goto(`/${logro.next.slug}`)
    expect(response?.status()).toBe(404)
  })

  test('en el móvil, las migas son solo el padre directo como enlace de vuelta', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: 'Metalogros' })).toBeHidden()
    const back = crumbs.getByRole('link', { name: logro.group.name })
    await expect(back).toBeVisible()
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      // Sin las entradas: a mitad de una, el texto aún es transparente.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(url)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
})

test.describe('página de un logro con vías', () => {
  const vias = logro.paths
  const viasUrl = `/${vias.slug}`

  test('las misiones comunes y las de la vía elegida, que cambia sin JavaScript', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(viasUrl)
    await expect(page.locator('.lo__meta')).toHaveText(vias.meta)
    const section = page.getByRole('region', { name: 'Las misiones' })
    const titles = section.locator('.lo-quest:visible h3')
    const numbers = section.locator('.lo-quest:visible .lo-quest__n')
    const common = vias.common.map((quest) => quest.name)
    const way = section.getByRole('group', { name: 'Desde la misión 4 hay dos caminos' })
    await expect(way.getByRole('radio')).toHaveCount(2)
    for (const [index, name] of vias.paths.entries()) {
      await way.getByRole('radio', { name, exact: true }).check()
      await expect(titles).toHaveText([...common, ...vias.split.map((pair) => pair[index]!.name)])
      await expect(numbers).toHaveText(['1', '2', '3', '4', '5'])
      // El mapa, igual: las comunes y las de esa vía.
      const pins = page.locator('.lo-pin__n:visible')
      await expect(pins).toHaveCount(5)
      expect(new Set(await pins.allTextContents())).toEqual(new Set(['1', '2', '3', '4', '5']))
    }
    await context.close()
  })

  test('las misiones de una vía entran al elegirla, no al llegar a la página', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(viasUrl)
    const list = page.locator('.lo__path:visible')
    await expect(list).toHaveCSS('animation-name', 'none')
    await page.getByRole('radio', { name: vias.paths[1]!, exact: true }).check()
    await expect(list).toHaveCSS('animation-name', 'lo-show')
  })

  test('señalar una misión enciende su sitio en el mapa, y su número lleva a la fila', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(viasUrl)
    const [row, other] = [page.locator('#mision-2'), page.locator('#mision-1')]
    const pin = page.locator('.lo-pin__n[data-i="1"]')
    const background = (locator: typeof row) =>
      locator.evaluate((node) => getComputedStyle(node).backgroundColor)
    const [quiet, plain] = [await background(pin), await background(row)]
    await row.hover()
    await expect.poll(() => background(pin)).not.toBe(quiet)
    await other.hover()
    await expect.poll(() => background(pin)).toBe(quiet)
    await pin.hover()
    await expect.poll(() => background(row)).not.toBe(plain)
    await pin.click()
    await expect(page).toHaveURL(/#mision-2$/)
    await expect(row).toBeInViewport()
    // El mapa es un dibujo de la lista: fuera del lector de pantalla y del tabulador.
    await expect(page.locator('.lo__map')).toHaveAttribute('aria-hidden', 'true')
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.goto(viasUrl)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
})
