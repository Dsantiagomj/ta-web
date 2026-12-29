import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { MODES, THEMES } from '../../src/lib/theme/theme.ts'
import { computedContrast } from './colors.ts'
import { expectImageLoaded } from './images.ts'
import { seedAchievement as logro } from './seed/achievements.ts'
import { seedDofus as dofus } from './seed/dofus-guides.ts'
import { seedChecklists } from './seed/checklists.ts'
import { seedGuide } from './seed/guides.ts'

// Las guías de Dofus (DESIGN.md, Dofus guides index y Dofus guide page), sobre las que siembra
// scripts/seed-e2e.ts: el Dofus Ocre completo, el Dofawa sin logros y el Jyfus En preparación.
// Todo lo que se ve sale de la colección dofus-guides y de su índice.

async function axe(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
}

test.describe('índice de las guías de Dofus', () => {
  const scene = (page: Page) => page.locator('.dscene')
  const cards = (page: Page) => page.locator('.dgal__list > li:visible')
  const searchbox = (page: Page) =>
    page.getByRole('searchbox', { name: 'Buscar un Dofus por su nombre' })

  test('pinta el título, la entradilla de Torre, los que tienen guía y los que están en camino', async ({
    page,
  }) => {
    const response = await page.goto('/guias-dofus')
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: 'Guías de Dofus' })).toBeVisible()
    await expect(page.getByText(dofus.index.intro)).toBeVisible()
    // Ninguna cifra en el título ni en la entradilla.
    await expect(page.locator('.dhead')).not.toContainText(/\d+ (guías|Dofus)/)

    // En el orden de Torre.
    await expect(cards(page)).toHaveCount(2)
    await expect(cards(page).nth(0)).toContainText(dofus.dofawa.name)
    await expect(cards(page).nth(1).getByRole('link')).toHaveAttribute(
      'href',
      `/${dofus.ocre.slug}`,
    )
    await expect(cards(page).nth(1)).toContainText(dofus.ocre.tag)
    // Un Dofus sin guía va aparte y sin enlace.
    const soon = page.getByRole('region', { name: 'En camino' })
    await expect(soon).toContainText(dofus.jyfus.name)
    await expect(soon.getByRole('link')).toHaveCount(0)
  })

  test('al elegir un huevo, la escena enseña sus misiones en orden y lleva a su guía', async ({
    page,
  }) => {
    await page.goto('/guias-dofus')
    // Sin el Dofus Vulbis, abre el primero de Torre.
    await expect(scene(page).getByRole('heading', { level: 2 })).toHaveText(dofus.dofawa.name)

    const row = page.getByRole('toolbar', { name: 'Elegir un Dofus' })
    await row.getByRole('button', { name: dofus.ocre.name }).click()
    await expect(row.getByRole('button', { name: dofus.ocre.name })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(scene(page).getByRole('heading', { level: 2 })).toHaveText(dofus.ocre.name)
    await expect(
      scene(page).getByRole('link', { name: 'Ver la guía', exact: true }),
    ).toHaveAttribute('href', `/${dofus.ocre.slug}`)
    // Un solo logro: su nombre lleva a su página y sus misiones, en orden, a las suyas.
    await expect(scene(page).getByRole('link', { name: logro.name })).toHaveAttribute(
      'href',
      `/${logro.slug}`,
    )
    const stops = scene(page).locator('.dscene__stop')
    await expect(stops).toHaveText([
      dofus.ocre.torreQuests.own,
      dofus.ocre.torreQuests.pair.join(' - '),
      dofus.ocre.torreQuests.noGuide,
    ])
    await expect(stops.nth(0).getByRole('link')).toHaveAttribute(
      'href',
      `/${seedGuide.prerequisite.slug}`,
    )
    await expect(stops.nth(2).getByRole('link')).toHaveCount(0)
    await expect(
      scene(page).getByRole('link', { name: 'Y 2 misiones más en la guía' }),
    ).toBeVisible()
  })

  test('la fila de huevos se recorre con las flechas', async ({ page }) => {
    await page.goto('/guias-dofus')
    const row = page.getByRole('toolbar', { name: 'Elegir un Dofus' })
    await row.getByRole('button', { name: dofus.dofawa.name }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(row.getByRole('button', { name: dofus.ocre.name })).toBeFocused()
    await expect(scene(page).getByRole('heading', { level: 2 })).toHaveText(dofus.ocre.name)
    // Un solo alto del tabulador en toda la fila.
    await expect(row.locator('[tabindex="0"]')).toHaveCount(1)
    await page.keyboard.press('Home')
    await expect(scene(page).getByRole('heading', { level: 2 })).toHaveText(dofus.dofawa.name)
  })

  test('la búsqueda lleva la escena al que encaja, y con Intro abre su guía', async ({ page }) => {
    await page.goto('/guias-dofus')
    const status = page.locator('.dhead__hint')
    await searchbox(page).fill('OCRE')
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page).first()).toContainText(dofus.ocre.name)
    await expect(page.getByRole('region', { name: 'En camino' })).toBeHidden()
    await expect(scene(page).getByRole('heading', { level: 2 })).toHaveText(dofus.ocre.name)
    await expect(status).toHaveText(`Intro abre ${dofus.ocre.name}`)

    await searchbox(page).fill(dofus.jyfus.name)
    await expect(status).toHaveText(`${dofus.jyfus.name}: guía en camino`)
    await expect(page.getByRole('region', { name: 'En camino' })).toBeVisible()

    await searchbox(page).fill('zurcarak')
    await expect(cards(page)).toHaveCount(0)
    await expect(status).toHaveText('Ningún Dofus se llama «zurcarak».')

    await searchbox(page).fill('ocre')
    await searchbox(page).press('Enter')
    await expect(page).toHaveURL(`/${dofus.ocre.slug}`)
  })

  test('las mazmorras que comparten los Dofus elegidos', async ({ page }) => {
    await page.goto('/guias-dofus')
    const shared = page.getByRole('region', { name: '¿Vas por varios a la vez?' })
    const boss = shared.getByRole('heading', { name: seedGuide.dungeon.boss.name })
    await expect(boss).toBeVisible()
    await expect(shared.getByRole('status')).toHaveText('Comparten una mazmorra.')
    await expect(shared.getByRole('link', { name: dofus.dofawa.name })).toHaveAttribute(
      'href',
      `/${dofus.dofawa.slug}`,
    )

    const ocre = shared.getByRole('button', { name: 'Ocre' })
    await expect(ocre).toHaveAttribute('aria-pressed', 'true')
    await ocre.click()
    await expect(ocre).toHaveAttribute('aria-pressed', 'false')
    await expect(boss).toBeHidden()
    await expect(shared.getByRole('status')).toHaveText('Elige al menos dos Dofus.')
    await ocre.click()
    await expect(boss).toBeVisible()
    // Este servidor lleva las cuentas apagadas: no hay planificador al que ir.
    await expect(shared.getByRole('link', { name: 'Abrir el planificador' })).toHaveCount(0)
  })

  test('los filtros dejan solo los de su tipo', async ({ page }) => {
    await page.goto('/guias-dofus')
    const primordial = page.getByRole('button', { name: 'Primordiales' })
    await primordial.click()
    await expect(primordial).toHaveAttribute('aria-pressed', 'true')
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page).first()).toContainText(dofus.ocre.name)
    await expect(page.getByRole('status').filter({ hasText: '1 encontrado' })).toHaveCount(1)
    await page.getByRole('button', { name: 'Todos', exact: true }).click()
    await expect(cards(page)).toHaveCount(2)
  })

  test('los antetítulos del índice y de la portada van en el acento y Lexend', async ({ page }) => {
    for (const [path, selector] of [
      ['/guias-dofus', '.dhead__eyebrow'],
      ['/', '.hero__eyebrow'],
    ]) {
      await page.goto(path)
      const look = await page.locator(selector).evaluate((el) => {
        const probe = document.createElement('i')
        probe.style.color = 'var(--color-accent)'
        el.append(probe)
        const accent = getComputedStyle(probe).color
        probe.remove()
        const s = getComputedStyle(el)
        return {
          accent: s.color === accent,
          family: s.fontFamily.split(',')[0].replaceAll('"', ''),
        }
      })
      expect(look, path).toEqual({ accent: true, family: 'Lexend' })
    }
  })

  // El relleno del elegido no llega a 3:1 en todos los temas (el lima de Amakna claro): lleva un
  // borde, y uno de los dos, el borde o el relleno, pasa 3:1 sobre el fondo (WCAG 1.4.11).
  for (const theme of THEMES) {
    for (const mode of MODES) {
      test(`el filtro elegido se distingue (3:1) en ${theme} ${mode}`, async ({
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
        await page.goto('/guias-dofus')
        const [ground, fill, ring] = await page
          .locator('.dgal__filters [aria-pressed="true"]')
          .evaluate((button) => {
            const look = getComputedStyle(button)
            const root = getComputedStyle(document.documentElement)
            return [root.backgroundColor, look.backgroundColor, look.borderTopColor]
          })
        expect(
          Math.max(computedContrast(fill, ground), computedContrast(ring, ground)),
        ).toBeGreaterThanOrEqual(3)
      })
    }
  }

  test('sin JavaScript se ven la escena y todas las tarjetas, sin lo que no haría nada', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/guias-dofus')
    await expect(cards(page)).toHaveCount(2)
    await expect(scene(page).getByRole('link', { name: 'Ver la guía', exact: true })).toBeVisible()
    await expect(page.locator('.dhead__q')).toBeHidden()
    await expect(page.locator('.dgal__filters')).toBeHidden()
    await expect(page.locator('.dscene__row')).toBeHidden()
    await context.close()
  })

  test('con movimiento reducido, el huevo no flota', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/guias-dofus')
    await expect(scene(page)).toHaveAttribute('data-live')
    await expect(scene(page).locator('.dscene__egg img')).toHaveCSS('animation-name', 'none')
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.goto('/guias-dofus')
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      expect(await axe(page)).toEqual([])
    })
  }
})

test.describe('página de una guía de Dofus', () => {
  const url = `/${dofus.ocre.slug}`

  test('las migas, la cabecera con el huevo, la ficha con Prerrequisitos, la checklist y la intro', async ({
    page,
  }) => {
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: 'Guías de Dofus' })).toHaveAttribute(
      'href',
      '/guias-dofus',
    )
    const header = page.locator('header.dg-head')
    await expect(header.getByRole('heading', { level: 1, name: dofus.ocre.name })).toBeVisible()
    await expect(header.locator('.qhead__meta')).toContainText(dofus.ocre.meta)
    await expect(header.locator('.qhead__meta')).toContainText(dofus.ocre.tag)
    // La cabecera del logro: nada más que el huevo, el título y el subtítulo.
    await expect(header.getByRole('heading', { level: 2 })).toHaveCount(0)
    const prerequisites = page.locator('.lsheet').getByRole('region', { name: 'Prerrequisitos' })
    await expect(prerequisites.getByText(dofus.ocre.prerequisite)).toBeVisible()
    // La checklist de su Dofus publicada en la web (la semilla del Nebuloso apunta a esta
    // guía), no la de Squarespace que guarda la guía.
    await expect(
      page.getByRole('link', { name: new RegExp(dofus.ocre.checklist.name) }),
    ).toHaveAttribute('href', `/${seedChecklists.nebuloso.slug}`)
    await expect(page.getByText(dofus.ocre.intro)).toBeVisible()
  })

  test('la ficha va a la derecha desde 64rem, abierta, a la altura de las migas', async ({
    page,
  }) => {
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    const parts = page.getByRole('region', { name: 'El logro' })
    const sheet = page.locator('.lsheet')
    for (const width of [1440, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      const [side, list, top] = [
        (await sheet.boundingBox())!,
        (await parts.boundingBox())!,
        (await crumbs.boundingBox())!,
      ]
      expect(side.x).toBeGreaterThanOrEqual(list.x + list.width)
      expect(Math.abs(side.y - top.y)).toBeLessThan(2)
      // Como la ficha del logro: unos 20rem.
      expect(side.width).toBeLessThan(21 * 17.6)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
    // Abierta y quieta: pulsar su título no la pliega.
    for (const name of ['Prerrequisitos', 'Necesitarás']) {
      const part = sheet.getByRole('region', { name })
      await expect(part.locator('details')).toHaveAttribute('open', '')
      await part.locator('summary').click()
      await expect(part.locator('details')).toHaveAttribute('open', '')
    }
  })

  test('desde 64rem la ficha se queda a la vista al bajar y, si no cabe, se desplaza sola', async ({
    page,
  }) => {
    // Torre, 2026-12-02: la columna de los objetos y los prerrequisitos, fija a la derecha.
    // Una ventana baja para que la ficha no quepa entera.
    const height = 400
    await page.setViewportSize({ width: 1440, height })
    await page.goto(url)
    const sheet = page.locator('.lsheet')
    await expect(sheet).toHaveCSS('position', 'sticky')
    await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400)
    const header = (await page.locator('.site-hdr').boundingBox())!
    const box = (await sheet.boundingBox())!
    // Bajo la cabecera, entera en la ventana y por encima del botón de Ko-fi.
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
    const fab = (await page.locator('.kofi-fab').boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(fab.y)
    // Lo que no cabe se ve desplazando la ficha, sin mover la página.
    expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0)
    await sheet.hover()
    await page.mouse.wheel(0, 200)
    await expect.poll(() => sheet.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1440,
    )
  })

  test('en el móvil la ficha va plegada entre la cabecera y la entrada, y se abre al pulsarla', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    const header = (await page.locator('header.dg-head').boundingBox())!
    const sheet = (await page.locator('.lsheet').boundingBox())!
    const intro = (await page.getByText(dofus.ocre.intro).boundingBox())!
    expect(sheet.y).toBeGreaterThanOrEqual(header.y + header.height)
    expect(intro.y).toBeGreaterThanOrEqual(sheet.y + sheet.height)
    const needs = page.locator('.lsheet').getByRole('region', { name: 'Necesitarás' })
    await expect(needs.locator('details')).not.toHaveAttribute('open', '')
    await expect(needs.getByText(dofus.ocre.needsNote)).toBeHidden()
    await needs.locator('summary').click()
    await expect(needs.getByText(dofus.ocre.needsNote)).toBeVisible()
  })

  test('Necesitarás: el objeto copia su nombre para buscarlo en el juego', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const needs = page.getByRole('region', { name: 'Necesitarás' })
    await expect(needs.getByText(dofus.ocre.needsNote)).toBeVisible()
    const [item] = dofus.ocre.needsItems
    await needs.getByRole('button', { name: `Copiar ${item!.name}` }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(item!.name)
  })

  test('Necesitarás: una fila por línea, los objetos y después la nota de Torre, aunque vaya en medio', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const needs = page.getByRole('region', { name: 'Necesitarás' })
    const rows = needs.locator('.lneeds__list > li')
    // La mazmorra, los objetos y la nota.
    await expect(rows).toHaveCount(1 + dofus.ocre.needsItems.length + 1)
    await expect(rows.last()).toContainText(dofus.ocre.needsNote)
    const boxes = await rows.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect),
    )
    for (const [above, below] of boxes.slice(0, -1).map((box, i) => [box, boxes[i + 1]!])) {
      expect(below.y).toBeGreaterThanOrEqual(above.y + above.height - 1)
      expect(Math.abs(below.x - above.x)).toBeLessThan(1)
    }
    // Una nota de dos párrafos los pone uno debajo del otro, no lado a lado.
    const first = await needs.getByText(dofus.ocre.needsNote, { exact: true }).boundingBox()
    const second = await needs.getByText(dofus.ocre.needsNoteMore, { exact: true }).boundingBox()
    expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height - 1)
    expect(Math.abs(second!.x - first!.x)).toBeLessThan(2)
  })

  test('el logro trae las misiones como las escribe Torre; la suelta lleva su nota', async ({
    page,
  }) => {
    await page.goto(url)
    const parts = page.getByRole('region', { name: 'El logro' })
    await expect(parts.getByRole('link', { name: logro.name, exact: true })).toHaveAttribute(
      'href',
      `/${logro.slug}`,
    )
    // Las misiones del logro son las de Torre, con su texto, no las de la página de logro.
    const { torreQuests } = dofus.ocre
    const achievementQuests = parts.getByRole('list').first()
    await expect(achievementQuests.getByRole('listitem')).toHaveCount(3)
    await expect(achievementQuests.getByRole('link', { name: torreQuests.own })).toHaveAttribute(
      'href',
      `/${seedGuide.prerequisite.slug}`,
    )
    // Una fila con dos guías: cada trozo de su texto enlaza la suya.
    const [first, second] = torreQuests.pair
    const pair = achievementQuests.getByRole('listitem').nth(1)
    await expect(pair).toContainText(torreQuests.pair.join(' - '))
    await expect(pair.getByRole('link', { name: first! })).toHaveAttribute(
      'href',
      `/${seedGuide.slug}`,
    )
    await expect(pair.getByRole('link', { name: second! })).toHaveAttribute(
      'href',
      `/${seedGuide.prerequisite.slug}`,
    )
    const noGuide = achievementQuests.getByRole('listitem').nth(2)
    await expect(noGuide).toContainText(torreQuests.noGuide)
    await expect(noGuide).toContainText('Sin guía todavía')
    await expect(noGuide.getByRole('link')).toHaveCount(0)
    // La página de logro tiene «El cazador cazado»: no sale, sale el texto de Torre.
    await expect(parts.getByText('El cazador cazado', { exact: true })).toHaveCount(0)

    await expect(parts.getByRole('heading', { name: dofus.ocre.looseTitle })).toBeVisible()
    await expect(parts.getByText(dofus.ocre.looseNote)).toBeVisible()
    await expect(parts.getByRole('link', { name: seedGuide.title }).first()).toHaveAttribute(
      'href',
      `/${seedGuide.slug}`,
    )
    // Lo que Torre enlaza que no es una misión queda en su lista, sin número de misión.
    const linkRow = parts
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: dofus.ocre.looseLink.title }) })
    await expect(linkRow.getByRole('link')).toHaveAttribute('href', dofus.ocre.looseLink.link)
    await expect(linkRow).toContainText(dofus.ocre.looseLink.note)
    await expect(linkRow).not.toContainText(/Misión \d/)
  })

  // WCAG 2.4.7: en una fila con varias guías el enlace no cubre la fila (sin ::after), así que
  // el anillo de foco lo lleva el propio enlace.
  test('cada enlace de una fila con varias guías enseña el foco del teclado', async ({ page }) => {
    await page.goto(url)
    const [first] = dofus.ocre.torreQuests.pair
    const link = page
      .getByRole('region', { name: 'El logro' })
      .getByRole('list')
      .first()
      .getByRole('listitem')
      .nth(1)
      .getByRole('link', { name: first! })
    await link.focus()
    // focus() desde el script no siempre activa :focus-visible; el tabulador, sí.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    const ring = await link.evaluate((node) => {
      const own = getComputedStyle(node)
      const after = getComputedStyle(node, '::after')
      const drawn = (style: CSSStyleDeclaration) =>
        style.content !== 'none' &&
        style.outlineStyle !== 'none' &&
        parseFloat(style.outlineWidth) > 0
      return drawn(own) || drawn(after)
    })
    expect(ring).toBe(true)
  })

  test('las misiones en la lista numerada del logro, en una sola columna', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const parts = page.getByRole('region', { name: 'El logro' })
    const rows = parts.locator('.lq__list').first().locator('.lq__item')
    await expect(rows.first().locator('.lq__n')).toHaveText('1')
    const xs = await rows.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().x),
    )
    expect(new Set(xs).size).toBe(1)
    // Toda la fila abre la guía.
    const first = (await rows.first().boundingBox())!
    await page.mouse.click(first.x + first.width - 8, first.y + first.height / 2)
    await expect(page).toHaveURL(`/${seedGuide.prerequisite.slug}`)
  })

  test('sin lista lateral, con el Dofus anterior', async ({ page }) => {
    await page.goto(url)
    await expect(page.getByRole('complementary')).toHaveCount(0)
    const nav = page.getByRole('navigation', { name: 'Guías de Dofus' })
    await expect(nav.getByRole('link', { name: /Dofus anterior/ })).toHaveAttribute(
      'href',
      `/${dofus.dofawa.slug}`,
    )
  })

  test('el paso a paso (como la Piñata de pino): prosa, captura, paso y cierre', async ({
    page,
  }) => {
    await page.goto(`/${dofus.dofawa.slug}`)
    const body = page.getByRole('region', { name: 'Paso a paso' })
    await expect(body.getByText(dofus.dofawa.bodyIntro)).toBeVisible()
    await expect(body.getByRole('img', { name: dofus.dofawa.bodyImageAlt })).toBeVisible()
    await expect(body.getByText(/habla con Goblepino/)).toBeVisible()
    // Las coordenadas, como en las guías de misión: un chip que se copia.
    await expect(body.locator('.coord').first()).toContainText(/38,\s*-80/)
    await expect(body.getByText(dofus.dofawa.bodyOutro)).toBeVisible()
  })

  test('Necesitarás: cada mazmorra lleva el jefe que nombra, o el icono de mazmorra', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/${dofus.dofawa.slug}`)
    const needs = page.getByRole('region', { name: 'Necesitarás' })
    const [kumijo, generic] = dofus.dofawa.needsDungeons
    const row = (text: string) => needs.locator('.lneeds__list > li').filter({ hasText: text })
    // La nota de Torre, con su cantidad en negrita; a su lado, el jefe de la Casa de los
    // Espíritus.
    const named = row('Mazmorra Kumijo')
    await expect(named).toHaveText(kumijo!.replace(' x ', ' × '))
    await expect(named.locator('b')).toHaveText('1 ×')
    const boss = named.locator('.well img')
    await expect(boss).toHaveAttribute('src', /\/api\/media\/file\//)
    await expectImageLoaded(boss)
    // La que no nombra una sola mazmorra: el icono de mazmorra.
    await expect(row(generic!).locator('.well img')).toHaveAttribute(
      'src',
      '/img/game/jefes/crunchidor.webp',
    )
    // Un combate lleva el icono de combate.
    await expect(row(dofus.dofawa.needsCombat).locator('.well')).toHaveAttribute(
      'data-icon',
      'combat',
    )
    // El hueco va a la altura de la primera línea de la nota.
    const slot = (await named.locator('.well').boundingBox())!
    const line = await named.locator('.dg-note__t p').evaluate((p) => {
      const range = document.createRange()
      range.selectNodeContents(p)
      const [first] = range.getClientRects()
      return { y: first!.y, height: first!.height }
    })
    expect(Math.abs(slot.y + slot.height / 2 - (line.y + line.height / 2))).toBeLessThan(2)
  })

  test('un Dofus En preparación no tiene página', async ({ page }) => {
    const response = await page.goto(`/${dofus.jyfus.slug}`)
    expect(response?.status()).toBe(404)
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.goto(url)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      expect(await axe(page)).toEqual([])
    })
  }
})

test('el menú de Dofus lleva al índice y a cada guía publicada, desde la colección', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Dofus' }).click()
  const panel = page.locator('#menu-dofus')
  await expect(panel.getByRole('link', { name: 'Ver todas las guías' })).toHaveAttribute(
    'href',
    '/guias-dofus',
  )
  await expect(panel.getByRole('link', { name: dofus.ocre.name })).toHaveAttribute(
    'href',
    `/${dofus.ocre.slug}`,
  )
  await expect(panel.getByRole('link', { name: dofus.jyfus.name })).toHaveCount(0)
})
