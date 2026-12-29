import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, test } from '@playwright/test'

import { MODES } from '../../src/lib/theme/theme.ts'
import { frame, readingColumn } from './frame.ts'
import { expectImageLoaded } from './images.ts'
import { visualLines } from './meta-lines.ts'
import { expectNeedsColumns } from './needs-layout.ts'
import { draftGuide, E2E_PANEL_USER_10, seedGuide } from './seed/guides.ts'
import { still } from './fixtures/still'

// La página pública de una guía de misión (DESIGN.md, Quest guide), sobre las guías que
// siembra scripts/seed-e2e.ts antes de arrancar la app.

const url = `/${seedGuide.slug}`

/** Un personaje mucho más ancho que alto, como el Sello de Terrakurial (800 × 240). */
const makeWide = (img: Locator) =>
  img.evaluate((node: HTMLImageElement) => {
    node.parentElement?.querySelectorAll('source').forEach((source) => source.remove())
    node.removeAttribute('srcset')
    node.width = 800
    node.height = 240
    node.src =
      'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="240"/%3E'
    return node.decode()
  })

test.describe('página de guía', () => {
  test('pinta la cabecera: PNJ, título, subtítulo y las tres columnas', async ({ page }) => {
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)

    const header = page.locator('header.qhead')
    await expect(header.getByRole('heading', { level: 1, name: seedGuide.title })).toBeVisible()
    await expect(header.locator('.qhead__meta')).toHaveText(seedGuide.subtitle)
    // El logro va en las migas, no en el subtítulo.
    await expect(header.getByRole('link', { name: seedGuide.achievement.name })).toHaveCount(0)
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link')).toHaveText([
      'Metalogros',
      'Astrub',
      seedGuide.achievement.name,
    ])
    await expect(crumbs.getByRole('link', { name: seedGuide.achievement.name })).toHaveAttribute(
      'href',
      `/${seedGuide.achievement.slug}`,
    )

    // El PNJ que da la misión: su render importado, solo, y «Empieza con» su nombre y su
    // chincheta en una línea bajo el subtítulo.
    const giver = header.locator('figure.giver')
    await expect(giver.locator('img')).toHaveAttribute('alt', '')
    await expectImageLoaded(giver.locator('img'))
    await expect(giver).not.toContainText(seedGuide.start.npc)
    const start = header.locator('.qhead__start')
    await expect(start).toHaveText(`Empieza con ${seedGuide.start.npc} [7,-19]`)
    await expect(start.getByRole('button', { name: '[7,-19], copiar /travel 7,-19' })).toBeVisible()

    const prerequisites = header.getByRole('region', { name: 'Prerrequisitos' })
    await expect(
      prerequisites.getByRole('link', { name: seedGuide.prerequisite.title }),
    ).toHaveAttribute('href', `/${seedGuide.prerequisite.slug}`)
    await expect(header.getByRole('region', { name: 'Necesitarás' })).toContainText(
      '1 × Combate (solo)',
    )
    const rewards = header.getByRole('region', { name: 'Recompensas' })
    await expect(rewards).toContainText(/9\s800 a 16\s380 XP/)
    await expect(rewards).toContainText(/390 kamas/)
    // Los objetos van en la bolsa: cerrada, la lista no se ve; abierta, sí.
    const bag = rewards.getByRole('button', { name: `${seedGuide.rewardItems.length} objetos` })
    await expect(bag).toHaveAttribute('aria-expanded', 'false')
    for (const name of seedGuide.rewardItems) await expect(rewards.getByText(name)).toBeHidden()
    await bag.click()
    await expect(bag).toHaveAttribute('aria-expanded', 'true')
    const list = rewards.getByRole('list', { name: 'Objetos de recompensa' })
    await expect(list).toHaveAttribute('id', (await bag.getAttribute('aria-controls'))!)
    for (const name of seedGuide.rewardItems) await expect(list.getByText(name)).toBeVisible()
    // Cada objeto con su icono importado, en su hueco.
    await expect(list.locator('.well img')).toHaveCount(seedGuide.rewardItems.length)
    // Diferidos: cargan al abrir la bolsa, que cerrada no se pinta.
    for (const img of await list.locator('.well img').all()) {
      await expect
        .poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth))
        .toBeGreaterThan(0)
    }
    // Los iconos del juego, en sus huecos.
    for (const icon of ['mision', 'combate', 'xp', 'kamas', 'bolsa']) {
      await expect(header.locator(`img[src="/img/game/${icon}.webp"]`)).toHaveCount(1)
    }
  })

  test('Prerrequisitos y Necesitarás lado a lado, Recompensas debajo; en el móvil, apiladas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(url)
    const header = page.locator('header.qhead')
    const region = (name: string) => header.getByRole('region', { name, exact: true })
    const boxes = async () =>
      Promise.all(
        ['Prerrequisitos', 'Necesitarás', 'Recompensas'].map(
          async (name) => (await region(name).boundingBox())!,
        ),
      )
    const [pre, nec, rec] = await boxes()
    // Desde que la banda tiene sitio: las dos primeras en la misma fila, con un filete entre
    // ellas, y Recompensas en una franja bajo las dos.
    expect(Math.abs(pre.y - nec.y)).toBeLessThan(1)
    expect(nec.x).toBeGreaterThan(pre.x + pre.width)
    expect(
      await region('Necesitarás').evaluate((node) => getComputedStyle(node).borderLeftWidth),
    ).toBe('1px')
    expect(rec.y).toBeGreaterThanOrEqual(Math.max(pre.y + pre.height, nec.y + nec.height))
    expect(rec.x).toBeCloseTo(pre.x, 0)
    // A 1440px caben las tres en una fila: el PNJ está arriba y la banda va de lado a lado.
    await page.setViewportSize({ width: 1440, height: 900 })
    const wide = await boxes()
    expect(Math.abs(wide[2].y - wide[0].y)).toBeLessThan(1)
    await page.setViewportSize({ width: 1280, height: 900 })
    // Los títulos se leen como títulos: Lexend 700 sin mayúsculas, en el tono fijo de su
    // parte (DESIGN.md, Item hues): Necesitarás, el 1.
    const title = await region('Necesitarás')
      .getByRole('heading')
      .evaluate((node) => {
        const style = getComputedStyle(node)
        const probe = document.createElement('i')
        probe.style.color = 'var(--color-hue-1)'
        node.append(probe)
        const hue = getComputedStyle(probe).color
        probe.remove()
        return {
          family: style.fontFamily.split(',')[0].replaceAll('"', ''),
          weight: style.fontWeight,
          transform: style.textTransform,
          size: style.fontSize,
          hued: style.color === hue,
        }
      })
    expect(title).toEqual({
      family: 'Lexend',
      weight: '700',
      transform: 'none',
      size: `${1.125 * 17.6}px`,
      hued: true,
    })

    await page.setViewportSize({ width: 390, height: 844 })
    const [preM, necM, recM] = await boxes()
    expect(necM.y).toBeGreaterThanOrEqual(preM.y + preM.height)
    expect(recM.y).toBeGreaterThanOrEqual(necM.y + necM.height)

    const needs = region('Necesitarás')
    for (const { name, quantity } of seedGuide.needsItems) {
      await expect(needs.getByRole('button', { name: `Copiar ${name}` })).toBeVisible()
      await expect(needs).toContainText(`${quantity} × ${name}`)
    }
    // La nota «1 x Pico de tofu.» nombra un objeto del juego que la guía no enlaza: sale con
    // los objetos, con su icono, y no como nota.
    const noted = needs.locator('.needs__items > li').filter({ hasText: 'Pico de tofu' })
    await expect(noted.getByRole('button', { name: 'Copiar Pico de tofu' })).toBeVisible()
    await expect(noted.locator('.well img')).toHaveAttribute('src', /\/api\/media\/file\//)
    await expect(
      needs.locator('.needs__notes > li').filter({ hasText: 'Pico de tofu' }),
    ).toHaveCount(0)
    // Con la columna de la guía a 73rem, Necesitarás tiene sitio para dos columnas de objetos
    // al lado de Prerrequisitos.
    await expectNeedsColumns(page, needs)
  })

  test('Necesitarás: una nota de mazmorra lleva el jefe que nombra, o el icono de mazmorra', async ({
    page,
  }) => {
    await page.goto(url)
    const needs = page.locator('header.qhead').getByRole('region', { name: 'Necesitarás' })
    const row = (text: string) => needs.locator('.needs__notes > li').filter({ hasText: text })
    // La que nombra la Casa de los Espíritus: su jefe, importado a Media.
    const boss = row('Mazmorra Kumijo').locator('.well img')
    await expect(boss).toHaveAttribute('src', /\/api\/media\/file\//)
    await expect
      .poll(() => boss.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0)
    // La que no nombra una sola mazmorra: el icono de mazmorra.
    await expect(row('Mazmorras nivel 200').locator('.well img')).toHaveAttribute(
      'src',
      '/img/game/jefes/crunchidor.webp',
    )
    // Un combate sigue con el suyo, y una nota cualquiera, sin hueco.
    await expect(row('Combate (solo)').locator('.well img')).toHaveAttribute(
      'src',
      '/img/game/combate.webp',
    )
    await expect(row('Hechizo Captura de almas').locator('.well')).toHaveCount(0)
    // El hueco va a la altura de la primera línea de la nota.
    const slot = (await row('Mazmorra Kumijo').locator('.well').boundingBox())!
    const text = row('Mazmorra Kumijo').locator('> span:not(.well)')
    const line = await text.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      const first = range.getClientRects()[0]!
      return { y: first.y, height: first.height }
    })
    expect(Math.abs(slot.y + slot.height / 2 - (line.y + line.height / 2))).toBeLessThan(2)

    // La mazmorra que Torre eligió a mano en la guía («Mazmorras de las notas») gana al
    // nombre, que solo no casa con ninguna; la de Grunob no está en la semilla.
    await page.goto(`/${seedGuide.prerequisite.slug}`)
    await expect(row('Mazmorra Kodámade').locator('.well img')).toHaveAttribute(
      'src',
      /\/api\/media\/file\//,
    )
    await expect(row('Mazmorra de Grunob').locator('.well img')).toHaveAttribute(
      'src',
      '/img/game/jefes/crunchidor.webp',
    )
  })

  test('Necesitarás: las notas se leen de arriba abajo y su texto empieza a la misma altura', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const notes = page
      .locator('header.qhead')
      .getByRole('region', { name: 'Necesitarás' })
      .locator('.needs__notes > li')
    expect(await notes.count()).toBeGreaterThanOrEqual(3)
    // En dos columnas, la segunda nota va debajo de la primera, no a su lado (decidido
    // 2026-12-14: en la rejilla se leían en zigzag).
    const [first, second] = [
      (await notes.nth(0).boundingBox())!,
      (await notes.nth(1).boundingBox())!,
    ]
    expect(Math.abs(second.x - first.x)).toBeLessThan(1)
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1)
    // Con hueco (combate, mazmorra) o sin él, el texto de cada nota empieza igual de lejos
    // del borde de su columna.
    const offsets = await notes.evaluateAll((rows) =>
      rows.map((row) => {
        const text = row.querySelector(':scope > span:not(.well)')!
        return Math.round(text.getBoundingClientRect().left - row.getBoundingClientRect().left)
      }),
    )
    expect(new Set(offsets).size).toBe(1)
  })

  for (const width of [390, 768, 1440]) {
    test(`a ${width}px, el PNJ mira al título desde su derecha, entero y con aire arriba`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!
      const render = page.locator('figure.giver img')
      const box = (await render.boundingBox())!
      expect(box.x).toBeGreaterThan(title.x + title.width - 1)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      // El render que mira a la izquierda (dirección 3).
      expect(await render.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('left')
      // Pegado a la cabecera del sitio, el personaje parecía cortado (el dueño, 2026-12-29).
      const bar = (await page.locator('.site-hdr').boundingBox())!
      expect(box.y - (bar.y + bar.height)).toBeGreaterThanOrEqual(width < 768 ? 24 : 48)
      const start = page.locator('.qhead__start')
      await expect(start.locator('.coord')).toBeVisible()
      expect((await start.boundingBox())!.y).toBeGreaterThan(title.y + title.height)
    })
  }

  test('el paisaje de la zona se ve en lo alto, detrás de la cabecera', async ({ page }) => {
    await page.goto(url)
    const top = page.locator('.zone-top')
    await expectImageLoaded(top.locator('img'))
    const bar = (await page.locator('.site-hdr').boundingBox())!
    expect(Math.abs((await top.boundingBox())!.y - (bar.y + bar.height))).toBeLessThan(2)
  })

  test('en el móvil, el subtítulo se parte entre sus partes y ninguna línea empieza por el guion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const meta = page.locator('.qhead__meta')
    await expect(meta).toHaveText(seedGuide.subtitle)
    // «Misión de Astrub - Nivel 20 -» y «Misión 2 de 3»: ni «Misión» sola al final ni «- Nivel».
    expect(await visualLines(meta)).toEqual(['Misión de Astrub - Nivel 20 -', 'Misión 2 de 3'])
  })

  test('en el móvil, las migas son solo el logro, como enlace de vuelta', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: 'Astrub' })).toBeHidden()
    const back = crumbs.getByRole('link', { name: seedGuide.achievement.name })
    await expect(back).toBeVisible()
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  test('pinta la entrada, los pasos sin números, títulos ni casillas y el cierre', async ({
    page,
  }) => {
    await page.goto(url)
    await expect(page.getByText(seedGuide.intro)).toBeVisible()
    const steps = page.getByRole('region', { name: 'Pasos' })
    const items = steps.locator('ol > li')
    await expect(items).toHaveCount(seedGuide.steps.length)
    for (const index of seedGuide.steps.keys()) {
      await expect(items.nth(index)).toHaveAttribute('id', `paso-${index + 1}`)
    }
    await expect(items.locator('.qstep__n')).toHaveCount(0)
    await expect(steps.getByRole('checkbox')).toHaveCount(0)
    await expect(
      steps.getByRole('heading', { level: 3, name: /protege a las anutrof/ }),
    ).toHaveCount(0)

    await expect(page.getByRole('note')).toContainText(seedGuide.callout)
    await expect(
      page.getByRole('note').getByRole('heading', { name: '¡Importante!' }),
    ).toBeVisible()
    const tips = page.getByRole('complementary', { name: 'Recomendaciones de Torre' })
    await expect(tips).toContainText(seedGuide.tips)
    await expect(tips.locator('img')).toHaveAttribute('src', '/img/torre/recorte.webp')

    await expect(
      page.getByRole('link', { name: `Ver el vídeo: ${seedGuide.video.title}` }),
    ).toBeVisible()
    await expect(page.getByText(seedGuide.outro)).toBeVisible()

    // Con prioridad, el paisaje de la cabecera y la primera captura, dentro del primer paso.
    await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(2)
    await expect(page.locator('.zone-top img')).toHaveAttribute('fetchpriority', 'high')
    await expect(items.first().locator('img[fetchpriority="high"]')).toHaveCount(1)
  })

  // Opción D de Torre: cada parte de la cabecera con su tono y los huecos en rombos con el marco
  // de lo que llevan. Los avisos, con su color entero, y Torre asomado a su bocadillo, sin líneas.
  for (const width of [1440, 390]) {
    test(`los tonos de la cabecera, los rombos, los avisos y Torre a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      const hue = (n: number) =>
        page.evaluate(
          (token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(),
          `--color-hue-${n}`,
        )
      const rgb = (hex: string) =>
        `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`
      const facts = page.locator('.qhead__facts')
      await expect(facts.getByRole('heading', { name: 'Prerrequisitos' })).toHaveCSS(
        'color',
        rgb(await hue(5)),
      )
      await expect(facts.getByRole('heading', { name: 'Necesitarás' })).toHaveCSS(
        'color',
        rgb(await hue(1)),
      )
      await expect(facts.getByRole('heading', { name: 'Recompensas' })).toHaveCSS(
        'color',
        rgb(await hue(2)),
      )
      const frame = (selector: string) =>
        facts
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el, '::before').borderTopColor)
      expect(await frame('.well[data-icon="xp"]')).toBe(rgb(await hue(3)))
      expect(await frame('.well[data-icon="kamas"]')).toBe(rgb(await hue(2)))

      const rect = async (selector: string) => {
        const box = (await page.locator(selector).first().boundingBox())!
        return { ...box, right: box.x + box.width, bottom: box.y + box.height }
      }
      // Quieto y a la vista: Torre se asoma con el desplazamiento.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const [face, title, bubble] = [
        await rect('.torre__face'),
        await rect('.torre > h3'),
        await rect('.torre__box'),
      ]
      expect(title.x).toBeGreaterThanOrEqual(face.right)
      expect(title.bottom).toBeLessThanOrEqual(bubble.y)
      expect(Math.abs(face.bottom - bubble.y)).toBeLessThan(1)
      const rem = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).fontSize),
      )
      expect(bubble.width).toBeLessThanOrEqual(50 * rem + 1)
      for (const selector of ['.torre__box', '.callout']) {
        await expect(page.locator(selector).first()).toHaveCSS(
          'border-top-color',
          'rgba(0, 0, 0, 0)',
        )
      }
      await expect(page.locator('.callout').first()).toHaveCSS('background-color', rgb('#f2c14e'))
    })
  }

  test('el combate: una fila por monstruo, con su imagen y «1 × Nombre»', async ({ page }) => {
    await page.goto(url)
    const fight = page.locator('ul.mobs')
    await expect(fight.getByRole('listitem')).toHaveCount(seedGuide.fight.length)
    for (const { name } of seedGuide.fight) await expect(fight).toContainText(`1 × ${name}`)
    await expect(fight.locator('.well img')).toHaveCount(seedGuide.fight.length)
    // La frase que lo presenta se queda en el texto.
    await expect(page.locator('.qstep').getByText('Vas a empezar una lucha contra:')).toBeVisible()
  })

  test('un personaje muy ancho no tapa el título ni ensancha la página', async ({ page }) => {
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      const giver = page.locator('figure.giver')
      await makeWide(giver.locator('img'))
      const title = page.locator('.qhead__title')
      const words = await title.evaluate((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return range.getBoundingClientRect().right
      })
      const box = (await giver.locator('img').boundingBox())!
      expect(box.x, `a ${width} px`).toBeGreaterThanOrEqual(words)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  })

  test('la guía acaba con la siguiente misión como una escena, solo si su guía está publicada', async ({
    page,
  }) => {
    await page.goto(`/${seedGuide.prerequisite.slug}`)
    const end = page.locator('#fin')
    const next = end.locator('a.fin__next')
    await expect(next).toHaveAttribute('href', url)
    await expect(next).toContainText('Siguiente misión')
    await expect(next).toContainText(seedGuide.title)
    await expect(next).toContainText(
      `Nivel ${seedGuide.level}. Te la da ${seedGuide.start.npc} [7,-19] al terminar esta.`,
    )
    await next.scrollIntoViewIfNeeded()
    await expectImageLoaded(end.locator('.fin__giver img'))
    // Quien la da, aunque sea muy ancho, deja su sitio al título.
    await makeWide(end.locator('.fin__giver img'))
    const title = (await next.boundingBox())!
    const giver = (await end.locator('.fin__giver img').boundingBox())!
    expect(giver.x).toBeGreaterThanOrEqual(title.x + title.width)
    expect(title.width).toBeGreaterThan(giver.width)
    // La cadena del logro: esta, sin enlace; la siguiente lleva a su guía.
    const chain = end.getByRole('navigation', { name: 'Cadena del logro' })
    await expect(chain.locator('[aria-current="page"]')).toHaveText(seedGuide.prerequisite.title)
    await expect(chain.getByRole('link', { name: seedGuide.title })).toHaveAttribute('href', url)
    await next.click()
    await expect(page).toHaveURL(new RegExp(`${url}$`))

    // La siguiente de Seis pies bajo tierra solo tiene un borrador: no hay adónde seguir.
    await expect(page.locator('a.fin__next')).toHaveCount(0)
    await expect(page.locator('#fin .chain [aria-current="page"]')).toHaveText(seedGuide.title)
  })

  test('al seguir con la misión, su título y quien la da viajan hasta la cabecera de su guía', async ({
    page,
  }) => {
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
    const travelled = (name: string) =>
      expect
        .poll(() => page.evaluate(() => sessionStorage.getItem('viaje')))
        .toContain(`::view-transition-group(${name})`)
    await page.goto(`/${seedGuide.prerequisite.slug}`)
    const next = page.locator('a.fin__next')
    await next.scrollIntoViewIfNeeded()
    await next.click()
    await expect(page).toHaveURL(new RegExp(`${url}$`))
    await travelled('quest-title')
    await travelled('quest-giver')
  })

  // A todo el ancho de la ventana y a la izquierda, tras el margen lateral (tests/e2e/frame.ts),
  // en cualquier pantalla: sin franja vacía a la derecha (Torre, 2026-11-17). Por encima de
  // 110rem de contenido, centrado. Lo que no debe estirarse (el texto, las capturas) se para
  // dentro.
  test('una sola columna a la izquierda, a todo el ancho, con los pasos separados por una línea', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    // Sin la lista «Pasos» al lado.
    await expect(page.getByRole('navigation', { name: 'Pasos' })).toHaveCount(0)
    const article = () => page.locator('main.quest > article').boundingBox()
    for (const width of [1440, 2560, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      const box = (await article())!
      expect(box.width, `${width}px`).toBeCloseTo(frame(width).width, 0)
      expect(box.x, `${width}px`).toBeCloseTo(frame(width).left, 0)
    }

    const items = page.getByRole('region', { name: 'Pasos' }).locator('ol > li')
    const border = (index: number) =>
      items.nth(index).evaluate((step) => {
        const style = getComputedStyle(step)
        return [style.borderTopWidth, style.borderTopStyle, style.paddingBottom]
      })
    expect(await border(0)).toEqual(['0px', 'none', '35.2px'])
    expect(await border(1)).toEqual(['1px', 'solid', '35.2px'])
  })

  test('todo un 10 % más grande desde 1024px; los móviles y las tabletas, igual', async ({
    page,
  }) => {
    const root = () => page.evaluate(() => getComputedStyle(document.documentElement).fontSize)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    expect(await root()).toBe('17.6px')
    await page.setViewportSize({ width: 1024, height: 768 })
    expect(await root()).toBe('17.6px')
    await page.setViewportSize({ width: 1023, height: 768 })
    expect(await root()).toBe('16px')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await root()).toBe('16px')
  })

  // Tres o más capturas de un paso llenan la fila de margen a margen (Torre, 2026-11-17), a
  // 17:10, recortadas y centradas: columnas iguales con huecos de 1rem (17,6px con la raíz al
  // 110 %), dos hasta una fila de 81rem y tres después, así que ninguna pasa de 40rem
  // (704px). La fila es la columna de los pasos, con el mapa de la ruta al lado (tests/e2e/frame.ts).
  const GAP = 17.6
  const column = (width: number, columns: number) =>
    (readingColumn(width).width - (columns - 1) * GAP) / columns
  // Una sola o una pareja: 36rem (633,6px) cada una como mucho, el tamaño de la web anterior.
  const SHOT = 36 * 17.6

  test('una pareja de capturas, de 634px como mucho y 17:10; en el móvil, una por fila', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const shots = page.locator('#paso-1 .figs img')
    await expect(shots).toHaveCount(2)
    const pair = async (expected: number) => {
      const first = (await shots.nth(0).boundingBox())!
      const second = (await shots.nth(1).boundingBox())!
      expect(first.width).toBeCloseTo(expected, 0)
      expect(first.height).toBeCloseTo((first.width * 10) / 17, 0)
      expect(Math.abs(first.y - second.y)).toBeLessThan(1)
      // Las dos iguales, salvo el redondeo de los subpíxeles.
      expect(second.width).toBeCloseTo(first.width, 1)
      expect(second.height).toBeCloseTo(first.height, 1)
      expect(first.x).toBeCloseTo(frame(page.viewportSize()!.width).left, 0)
      expect(second.x - (first.x + first.width)).toBeCloseTo(GAP, 0)
    }
    await pair(column(1440, 2))
    expect(await shots.nth(1).evaluate((img) => getComputedStyle(img).objectFit)).toBe('cover')

    // En una pantalla ancha la pareja no crece (Torre, 2026-11-23: a 1920px medían 855px):
    // 36rem cada una, a la izquierda, y el resto de la fila queda vacío.
    await page.setViewportSize({ width: 1920, height: 900 })
    await pair(column(1920, 2))
    await page.setViewportSize({ width: 2560, height: 900 })
    await pair(SHOT)
    const second = (await shots.nth(1).boundingBox())!
    expect(readingColumn(2560).right - (second.x + second.width)).toBeGreaterThan(GAP)

    await page.setViewportSize({ width: 1024, height: 900 })
    await pair(column(1024, 2))

    await page.setViewportSize({ width: 390, height: 844 })
    const [top, below] = [(await shots.nth(0).boundingBox())!, (await shots.nth(1).boundingBox())!]
    expect(Math.round(top.width)).toBe(390 - 32)
    expect(below.y).toBeGreaterThan(top.y + top.height)
  })

  // Con una fila llena, la última captura acaba a un hueco del margen derecho como mucho, y
  // ninguna pasa de 40rem: dos hasta 1920px y tres a 2560px, donde la columna pasa de 81rem.
  test('las capturas de un paso llenan la fila hasta el margen derecho, sin pasar de 40rem', async ({
    page,
  }) => {
    const shots = page.locator('#paso-4 .figs img')
    const row = async () => {
      const boxes = await Promise.all(
        (await shots.all()).map(async (shot) => (await shot.boundingBox())!),
      )
      const top = boxes[0]!.y
      return boxes.filter((box) => Math.abs(box.y - top) < 1)
    }
    await page.goto(url)
    for (const [width, perRow] of [
      [1440, 2],
      [1728, 2],
      [1920, 2],
      [2560, 3],
    ] as const) {
      await page.setViewportSize({ width, height: 900 })
      await expect(shots).toHaveCount(4)
      const first = await row()
      expect(first, `${width}px`).toHaveLength(perRow)
      for (const box of first) {
        expect(box.width, `${width}px`).toBeCloseTo(column(width, perRow), 0)
        // Ninguna pasa de media fila.
        expect(box.width, `${width}px`).toBeLessThanOrEqual(column(width, 2) + 0.5)
      }
      expect(first[0]!.x).toBeCloseTo(frame(width).left, 0)
      const last = first.at(-1)!
      expect(readingColumn(width).right - (last.x + last.width), `${width}px`).toBeLessThanOrEqual(
        GAP,
      )
    }
  })

  // Una captura alta (el tooltip de un objeto) no se recorta (Torre, 2026-11-29): va entera,
  // con la altura de las demás de su fila y su propio ancho, a la izquierda de su columna.
  test('una captura alta va entera, con la altura de su fila', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const shots = page.locator('#paso-4 .figs img')
    await expect(shots).toHaveCount(4)
    const tall = page.locator('#paso-4 .figs__tall img')
    await expect(tall).toHaveCount(1)
    // Su ancho sale del archivo: mientras viene de camino mide 0.
    await expectImageLoaded(tall)
    const box = (await tall.boundingBox())!
    const figure = (await page.locator('#paso-4 .figs__tall').boundingBox())!
    // A 1440px, dos por fila: la alta es la segunda de la segunda fila, al lado de la tercera.
    const beside = (await shots.nth(2).boundingBox())!
    expect(box.height).toBeCloseTo(beside.height, 0)
    expect(box.height).toBeCloseTo((column(1440, 2) * 10) / 17, 0)
    // Su proporción, la del archivo (331 × 720): nada recortado.
    expect(box.width / box.height).toBeCloseTo(331 / 720, 2)
    expect(box.x).toBeCloseTo(figure.x, 0)
    expect(Math.abs(box.y - beside.y)).toBeLessThan(1)

    // En el móvil, como las demás: todo el ancho y sin recorte.
    await page.setViewportSize({ width: 390, height: 844 })
    const phone = (await tall.boundingBox())!
    expect(Math.round(phone.width)).toBe(390 - 32)
    expect(phone.width / phone.height).toBeCloseTo(331 / 720, 2)
  })

  // Una sola, debajo del texto, del tamaño de la web anterior: 36rem (633,6px) como mucho.
  test('un paso con una sola captura: el texto encima y la captura debajo, de 634px como mucho', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const alone = page.locator('#paso-3 .figs img')
    await expect(alone).toHaveCount(1)
    const shot = (await alone.boundingBox())!
    const text = (await page.locator('#paso-3 .qstep__body p').first().boundingBox())!
    expect(shot.width).toBeCloseTo(column(1440, 2), 0)
    expect(shot.height).toBeCloseTo((shot.width * 10) / 17, 0)
    expect(shot.x).toBeCloseTo(text.x, 0)
    expect(shot.y).toBeGreaterThan(text.y + text.height)

    await page.setViewportSize({ width: 2560, height: 900 })
    expect((await alone.boundingBox())!.width).toBeCloseTo(SHOT, 0)
    await page.setViewportSize({ width: 1024, height: 900 })
    expect((await alone.boundingBox())!.width).toBeCloseTo(column(1024, 2), 0)
  })

  // Torre (2026-11-29): las coordenadas apiladas encima de la rejilla no decían de qué
  // captura era cada una. Cada chip va ahora sobre la suya, en la misma celda.
  test('cada coordenada del final del texto va sobre su captura: en fila en el escritorio, pegada a la suya en el móvil', async ({
    page,
  }) => {
    await page.goto(url)
    const step = page.locator('#paso-5')
    const cells = step.locator('.figs .figs__cell')
    await expect(cells).toHaveCount(seedGuide.exits.length)
    // Las coordenadas del paso son la primera salida: no se repiten como chincheta.
    await expect(step.locator('.coord')).toHaveCount(seedGuide.exits.length)
    await expect(step.locator('.qstep__body > p .coord')).toHaveCount(0)
    // La alta toma el ancho del archivo: mientras viene de camino mide 0.
    await expectImageLoaded(cells.nth(1).locator('img'))

    const boxes = async () =>
      Promise.all(
        seedGuide.exits.map(async ({ x, y }, index) => {
          const cell = cells.nth(index)
          await expect(cell.locator('.coord')).toHaveAttribute('data-copy', `/travel ${x},${y}`)
          return {
            chip: (await cell.locator('.coord').boundingBox())!,
            shot: (await cell.locator('img').boundingBox())!,
          }
        }),
      )
    type Rect = { x: number; y: number; width: number; height: number }
    const attached = (box: { chip: Rect; shot: Rect }, label: string) => {
      // A la izquierda de su captura y 8px encima.
      expect(box.chip.x, label).toBeCloseTo(box.shot.x, 0)
      const gap = box.shot.y - (box.chip.y + box.chip.height)
      expect(gap, label).toBeGreaterThan(4)
      expect(gap, label).toBeLessThan(16)
    }

    for (const width of [1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      const [first, second] = await boxes()
      attached(first!, `${width}px, primera`)
      attached(second!, `${width}px, segunda`)
      // En fila: los dos chips a la misma altura, cada uno sobre su captura.
      expect(Math.abs(first!.chip.y - second!.chip.y), `${width}px`).toBeLessThan(1)
      expect(second!.chip.x, `${width}px`).toBeGreaterThan(first!.shot.x + first!.shot.width)
      // La pareja sigue en 36rem como mucho.
      expect(first!.shot.width, `${width}px`).toBeLessThanOrEqual(SHOT + 0.5)
      // La segunda es alta: con su chip encima sigue entera, con la altura de la primera.
      expect(second!.shot.height, `${width}px`).toBeCloseTo(first!.shot.height, 0)
      expect(second!.shot.width / second!.shot.height, `${width}px`).toBeCloseTo(331 / 720, 2)
    }
    await expect(cells.nth(1).locator('.figs__tall img')).toHaveCount(1)

    await page.setViewportSize({ width: 390, height: 844 })
    const [first, second] = await boxes()
    attached(first!, '390px, primera')
    attached(second!, '390px, segunda')
    // Una debajo de otra: el segundo chip va tras la primera captura, encima de la suya.
    expect(second!.chip.y).toBeGreaterThan(first!.shot.y + first!.shot.height)
  })

  // A 1024px, en ¿Dónde está mi samurái?, la lista cerrada de la bolsa (solo invisible) salía
  // de la ventana y daba scroll horizontal. La bolsa se lleva al borde derecho de la columna,
  // como en una guía con XP y kamas largos.
  for (const width of [320, 390, 640, 1024, 1280, 1440]) {
    test(`la bolsa no da scroll horizontal a ${width}px, ni cerrada ni abierta`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      const overflow = () =>
        page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      const bag = page.getByRole('button', { name: `${seedGuide.rewardItems.length} objetos` })
      await bag.evaluate((node) => {
        const row = node.closest('.qhead__rew') as HTMLElement
        row.style.justifyContent = 'flex-end'
      })
      expect(await overflow()).toBeLessThanOrEqual(0)
      await bag.click()
      const list = page.getByRole('list', { name: 'Objetos de recompensa' })
      await expect(list).toBeVisible()
      await still(page)
      const box = (await list.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(await overflow()).toBeLessThanOrEqual(0)
    })
  }

  // Abierta en una ventana ancha y estrechada después (o un giro del móvil): la lista no
  // puede quedarse con el desplazamiento de antes y salirse de la ventana.
  test('la bolsa abierta sigue dentro de la ventana al cambiar su tamaño', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const bag = page.getByRole('button', { name: `${seedGuide.rewardItems.length} objetos` })
    await bag.evaluate((node) => {
      const row = node.closest('.qhead__rew') as HTMLElement
      row.style.justifyContent = 'flex-end'
    })
    await bag.click()
    const list = page.getByRole('list', { name: 'Objetos de recompensa' })
    await expect(list).toBeVisible()
    await still(page)
    await page.setViewportSize({ width: 640, height: 900 })
    await still(page)
    expect(await overflow()).toBeLessThanOrEqual(0)
    if (await list.isVisible()) {
      const box = (await list.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(640)
    }
  })

  test('la bolsa se maneja con el teclado: Enter abre, Esc cierra y Tab fuera cierra', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const bag = page.getByRole('button', { name: `${seedGuide.rewardItems.length} objetos` })
    const list = page.getByRole('list', { name: 'Objetos de recompensa' })
    // Hasta la bolsa con el tabulador, como un lector que no usa el ratón.
    for (
      let tab = 0;
      tab < 40 && !(await bag.evaluate((node) => node === document.activeElement));
      tab++
    ) {
      await page.keyboard.press('Tab')
    }
    await expect(bag).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(bag).toHaveAttribute('aria-expanded', 'true')
    await expect(list).toBeVisible()
    // Desde 576px, un desplegable bajo el botón que no empuja el contenido.
    await still(page)
    const [button, popover] = [(await bag.boundingBox())!, (await list.boundingBox())!]
    expect(popover.y).toBeGreaterThan(button.y + button.height)
    expect(await list.evaluate((node) => getComputedStyle(node).position)).toBe('absolute')

    await page.keyboard.press('Escape')
    await expect(bag).toHaveAttribute('aria-expanded', 'false')
    await expect(list).toBeHidden()
    await expect(bag).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(list).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(bag).toHaveAttribute('aria-expanded', 'false')
    await expect(list).toBeHidden()

    // Un segundo clic la cierra, y también un clic fuera.
    await bag.click()
    await expect(list).toBeVisible()
    await bag.click()
    await expect(list).toBeHidden()
    await bag.click()
    await page.getByRole('heading', { level: 1 }).click()
    await expect(list).toBeHidden()
  })

  test('en el móvil, la lista de la bolsa se abre debajo, en la página', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const bag = page.getByRole('button', { name: `${seedGuide.rewardItems.length} objetos` })
    const list = page.getByRole('list', { name: 'Objetos de recompensa' })
    await expect(list).toBeHidden()
    await bag.click()
    await expect(list).toBeVisible()
    expect(await list.evaluate((node) => getComputedStyle(node).position)).toBe('static')
  })

  test('sin JavaScript, la lista de la bolsa se ve', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
    const page = await context.newPage()
    await page.goto(url)
    const list = page.getByRole('list', { name: 'Objetos de recompensa' })
    for (const name of seedGuide.rewardItems) await expect(list.getByText(name)).toBeVisible()
    await context.close()
  })

  test('sin render del PNJ, «Empieza con» lleva el nombre y las coordenadas, sin columna', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 800 })
    await page.goto(`/${seedGuide.prerequisite.slug}`)
    const header = page.locator('header.qhead')
    const { npc, x, y } = seedGuide.prerequisite.start
    await expect(header.locator('.qhead__start')).toContainText(`Empieza con ${npc}`)
    await expect(header.locator('.qhead__start .coord')).toContainText(`${x},${y}`)
    await expect(header.locator('figure.giver')).toHaveCount(0)
    await expect(header).not.toHaveAttribute('data-giver')
  })

  test('una guía sin bloques Paso se lee como prosa, sin pasos', async ({ page }) => {
    await page.goto(`/${seedGuide.prerequisite.slug}`)
    await expect(page.getByText('Habla con Hupe Esse.')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Pasos' })).toHaveCount(0)
  })

  test('lleva el SEO de la guía, su URL canónica y Open Graph', async ({ page }) => {
    await page.goto(url)
    await expect(page).toHaveTitle(seedGuide.seo.metaTitle)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      seedGuide.seo.metaDescription,
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`${url}$`),
    )
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article')
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  })

  test('un slug desconocido, sin publicar o mal escrito da 404 sin indexar', async ({ page }) => {
    for (const path of ['/no-existe', `/${draftGuide.slug}`, '/Seis-Pies']) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(404)
      await expect(
        page.getByRole('heading', { level: 1, name: 'Página no encontrada' }),
      ).toBeVisible()
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    }
  })

  test('las rutas propias del sitio siguen ganando a /[slug]', async ({ request }) => {
    expect((await request.get('/api/health')).status()).toBe(200)
    expect((await request.get('/robots.txt')).status()).toBe(200)
  })

  test('una captura de la guía se abre a pantalla completa: el original, ampliado sin recortar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const link = page.getByRole('link', { name: /^Ver imagen a pantalla completa/ }).first()
    await link.click()

    const viewer = page.getByRole('dialog', { name: 'Imagen a pantalla completa' })
    await expect(viewer).toBeVisible()
    await expect(viewer.getByText(seedGuide.image.caption)).toBeVisible()
    const image = viewer.locator('img')
    await expect(image).toHaveAttribute('alt', seedGuide.image.alt)
    // El archivo subido, no una variante «-800x…»: el mismo nombre que el de la semilla.
    const file = seedGuide.image.file.split('/').at(-1)!
    await expect(image).toHaveAttribute('src', new RegExp(`/${file.replace('.', '\\.')}$`))
    // El original es otra petición: sin él cargado, naturalWidth vale 0.
    await image.evaluate((img: HTMLImageElement) => img.decode())
    await still(page)
    const shown = await image.evaluate((img: HTMLImageElement) => {
      const box = img.getBoundingClientRect()
      return { w: box.width, h: box.height, nw: img.naturalWidth, nh: img.naturalHeight }
    })
    // Ampliado hasta llenar la pantalla, como mucho al doble, y sin recortar.
    expect(shown.w).toBeGreaterThan(shown.nw)
    expect(shown.w).toBeLessThanOrEqual(shown.nw * 2 + 0.5)
    expect(shown.h).toBeLessThanOrEqual(900)
    expect(shown.w / shown.h).toBeCloseTo(shown.nw / shown.nh, 1)

    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(link).toBeFocused()
  })

  test('en el visor se pasa de una captura a otra y el foco acaba en la última vista', async ({
    page,
  }) => {
    await page.goto(url)
    const links = page.locator('a[data-image-viewer]')
    const visible = await links.evaluateAll((all) =>
      all.flatMap((link, i) => (link.checkVisibility() ? [i] : [])),
    )
    expect(visible.length).toBeGreaterThan(1)
    const [first, second] = visible.map((i) => links.nth(i))
    const original = async (link: typeof links) =>
      link.evaluate((node) => (node as HTMLAnchorElement).href)
    await first!.click()
    const viewer = page.getByRole('dialog', { name: 'Imagen a pantalla completa' })
    const previous = viewer.getByRole('button', { name: 'Imagen anterior' })
    await expect(previous).toHaveAttribute('aria-disabled', 'true')
    await viewer.getByRole('button', { name: 'Imagen siguiente' }).click()
    await expect(viewer.locator('img')).toHaveAttribute('src', await original(second!))
    await page.keyboard.press('ArrowLeft')
    await expect(viewer.locator('img')).toHaveAttribute('src', await original(first!))
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(second!).toBeFocused()
    await expect(second!).toBeInViewport()
  })

  test('el vídeo sin portada no pisa el título con el botón a 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const frame = page.locator('.video__frame').first()
    const title = await frame.locator('.video__title').boundingBox()
    const badge = await frame.locator('.video__badge').boundingBox()
    const box = await frame.boundingBox()
    expect(title && badge && box).toBeTruthy()
    const [t, b, f] = [title!, badge!, box!]
    const overlap =
      t.x < b.x + b.width && b.x < t.x + t.width && t.y < b.y + b.height && b.y < t.y + t.height
    expect(overlap).toBe(false)
    // El título cabe entero en el marco.
    expect(t.y).toBeGreaterThanOrEqual(f.y)
    expect(t.y + t.height).toBeLessThanOrEqual(f.y + f.height)
  })

  test('un chip de coordenadas de la prosa copia su /travel', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto(url)
    await page
      .locator('p', { hasText: seedGuide.startLine })
      .getByRole('button', { name: '[7,-19], copiar /travel 7,-19' })
      .click()
    await expect(page.getByRole('status')).toHaveText('Copiado: /travel 7,-19')
  })

  for (const mode of MODES) {
    for (const bag of ['cerrada', 'abierta'] as const) {
      test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}, con la bolsa ${bag}`, async ({
        page,
        context,
        baseURL,
      }) => {
        await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
        await page.goto(url)
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
        if (bag === 'abierta') {
          await page.locator('.bag__btn').click()
          await expect(page.getByRole('list', { name: 'Objetos de recompensa' })).toBeVisible()
          // Desde arriba de la página: de un enlace a medias bajo la barra fija, axe mide solo lo
          // que asoma.
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        }
        await still(page)

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()

        expect(
          results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
        ).toEqual([])
      })
    }
  }
})

test.describe('vista previa de borradores', () => {
  test('sin sesión del panel no se activa', async ({ page }) => {
    const response = await page.goto(`/vista-previa?slug=${draftGuide.slug}`)
    expect(response?.status()).toBe(401)
    expect((await page.goto(`/${draftGuide.slug}`))?.status()).toBe(404)
    // La página de la vista previa tampoco enseña nada sin sesión: es un 404 y no se guarda.
    const direct = await page.goto(`/vista-previa/${draftGuide.slug}`)
    expect(direct?.status()).toBe(404)
    expect(direct?.headers()['cache-control']).toMatch(/no-store/)
    await expect(page.getByText(draftGuide.body)).toHaveCount(0)
  })

  test('el borrador nunca llega a la página pública, ni con sesión', async ({ page }) => {
    const login = await page.request.post('/api/users/login', { data: E2E_PANEL_USER_10 })
    expect(login.ok()).toBe(true)
    await page.goto(`/vista-previa?slug=${draftGuide.slug}`)
    await expect(page.getByText(draftGuide.body)).toBeVisible()
    // La página pública se guarda y es igual para todos: con sesión sigue siendo un 404.
    const response = await page.goto(`/${draftGuide.slug}`)
    expect(response?.status()).toBe(404)
    await expect(page.getByText(draftGuide.body)).toHaveCount(0)
  })

  test('la vista previa no se guarda: nunca lleva s-maxage', async ({ page }) => {
    const login = await page.request.post('/api/users/login', { data: E2E_PANEL_USER_10 })
    expect(login.ok()).toBe(true)
    const response = await page.goto(`/vista-previa/${draftGuide.slug}`)
    expect(response?.status()).toBe(200)
    expect(response?.headers()['cache-control']).toMatch(/no-store/)
    expect(response?.headers()['cache-control']).not.toMatch(/s-maxage/)
  })

  test('con sesión enseña el borrador sin indexar y se sale con un botón', async ({ page }) => {
    const login = await page.request.post('/api/users/login', { data: E2E_PANEL_USER_10 })
    expect(login.ok()).toBe(true)

    await page.goto(`/vista-previa?slug=${draftGuide.slug}`)
    await expect(page).toHaveURL(new RegExp(`/vista-previa/${draftGuide.slug}$`))
    await expect(page.getByRole('heading', { level: 1, name: draftGuide.title })).toBeVisible()
    await expect(page.getByText(draftGuide.body)).toBeVisible()
    // La vista previa vuelve a pedir la página al montarse: puede haber dos metas, ambas noindex.
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached()
    await expect(page.locator('meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0)

    const bar = page.getByRole('complementary', { name: 'Vista previa' })
    // Justo debajo de la cabecera (la pinta la página, no el layout), y la salida es un botón
    // fantasma (DESIGN.md, Draft preview).
    const barBox = (await bar.boundingBox())!
    const header = (await page.locator('[data-site-header]').boundingBox())!
    expect(Math.abs(barBox.y - (header.y + header.height))).toBeLessThanOrEqual(0.5)
    const exit = bar.getByRole('button', { name: 'Salir de la vista previa' })
    await expect(exit).toHaveAttribute('data-variant', 'ghost')
    await exit.click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeVisible()
  })

  test('el JavaScript de la vista previa no llega a los visitantes', async ({ page }) => {
    const scripts: Promise<string>[] = []
    page.on('response', (response) => {
      if (response.request().resourceType() === 'script') scripts.push(response.text())
    })
    await page.goto(url)
    await page.waitForLoadState('networkidle')
    expect(await page.content()).not.toContain('LivePreviewRefresh')
    // El aviso con el que la página le dice al panel que está lista: solo lo lleva el código de
    // la vista previa en vivo de Payload, que pesa unos 5 KB y no cabe en el presupuesto.
    const bodies = await Promise.all(scripts)
    expect(bodies.length).toBeGreaterThan(0)
    expect(bodies.filter((body) => body.includes('payload-live-preview')).length).toBe(0)
    await expect(page.getByRole('complementary', { name: 'Vista previa' })).toHaveCount(0)
  })
})

// El modo compacto es de Premium y necesita las cuentas (PREM-2): con ellas apagadas, la guía
// no enseña el selector y /compacto no existe (tests/e2e/cuentas-compacto.spec.ts, encendidas).
test('con las cuentas apagadas, ni selector de vista ni /compacto', async ({ page }) => {
  await page.goto(`/${seedGuide.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seedGuide.title)
  await expect(page.getByRole('navigation', { name: 'Vista de la guía' })).toHaveCount(0)
  const response = await page.goto(`/compacto/${seedGuide.slug}`)
  expect(response!.status()).toBe(404)
})
