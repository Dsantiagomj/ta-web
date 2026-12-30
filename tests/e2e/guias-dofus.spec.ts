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
    // Un solo logro: su nombre lleva a su página y sus misiones, en orden, a su sitio en la guía.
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
    for (const [index, id] of ['m1', 'm2', 'm3'].entries()) {
      await expect(stops.nth(index).getByRole('link')).toHaveAttribute(
        'href',
        `/${dofus.ocre.slug}#${id}`,
      )
    }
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

  test('la llegada: las migas, el nombre, lo que se hace, «Empezar», la checklist y Torre', async ({
    page,
  }) => {
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: 'Guías de Dofus' })).toHaveAttribute(
      'href',
      '/guias-dofus',
    )
    const arrival = page.locator('.darr')
    await expect(arrival.getByRole('heading', { level: 1, name: dofus.ocre.name })).toBeVisible()
    await expect(arrival.locator('.darr__facts')).toContainText(dofus.ocre.work)
    await expect(arrival.locator('.darr__facts')).toContainText(dofus.ocre.level)
    await expect(arrival.getByRole('link', { name: 'Empezar' })).toHaveAttribute(
      'href',
      `/${seedGuide.prerequisite.slug}`,
    )
    // La checklist de su Dofus publicada en la web (la semilla del Nebuloso apunta a esta
    // guía), no la de Squarespace que guarda la guía.
    await expect(arrival.getByRole('link', { name: 'Abrir su checklist' })).toHaveAttribute(
      'href',
      `/${seedChecklists.nebuloso.slug}`,
    )
    await expect(arrival.getByText(dofus.ocre.intro)).toBeVisible()
    const prerequisites = page.getByRole('region', { name: 'Prerrequisitos' })
    await expect(prerequisites.getByText(dofus.ocre.prerequisite)).toBeVisible()
  })

  test('el camino: el logro con las misiones que escribe Torre, y la parada suelta con su nota', async ({
    page,
  }) => {
    await page.goto(url)
    const [stop, loose] = [page.locator('#p1'), page.locator('#p2')]
    await expect(stop.getByRole('link', { name: logro.name, exact: true })).toHaveAttribute(
      'href',
      `/${logro.slug}`,
    )
    // Las misiones del logro son las de Torre, con su texto, no las de la página de logro.
    const { torreQuests } = dofus.ocre
    const rows = stop.getByRole('list').getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.first().getByRole('link', { name: torreQuests.own })).toHaveAttribute(
      'href',
      `/${seedGuide.prerequisite.slug}`,
    )
    // Una fila con dos guías: cada trozo de su texto enlaza la suya.
    const [first, second] = torreQuests.pair
    const pair = rows.nth(1)
    await expect(pair).toContainText(torreQuests.pair.join(' - '))
    await expect(pair.getByRole('link', { name: first! })).toHaveAttribute(
      'href',
      `/${seedGuide.slug}`,
    )
    await expect(pair.getByRole('link', { name: second! })).toHaveAttribute(
      'href',
      `/${seedGuide.prerequisite.slug}`,
    )
    await expect(rows.nth(2)).toContainText(torreQuests.noGuide)
    await expect(rows.nth(2)).toContainText('Sin guía todavía')
    await expect(rows.nth(2).getByRole('link')).toHaveCount(0)

    await expect(loose.getByRole('heading', { name: dofus.ocre.looseTitle })).toBeVisible()
    await expect(loose.getByText(dofus.ocre.looseNote)).toBeVisible()
    // Lo que Torre enlaza que no es una misión: su nombre y su nota, sin nada que marcar.
    const linkRow = loose
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: dofus.ocre.looseLink.title }) })
    await expect(linkRow.getByRole('link')).toHaveAttribute('href', dofus.ocre.looseLink.link)
    await expect(linkRow).toContainText(dofus.ocre.looseLink.note)
    await expect(linkRow).not.toHaveAttribute('data-q')
  })

  test('la fila entera abre la guía de su misión', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const row = page.locator('#m1')
    await row.scrollIntoViewIfNeeded()
    const box = (await row.boundingBox())!
    await page.mouse.click(box.x + 20, box.y + box.height / 2)
    await expect(page).toHaveURL(`/${seedGuide.prerequisite.slug}`)
  })

  test('una misión abierta desde el camino sigue dentro de él, y su final lleva a la siguiente', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const first = `/${seedGuide.prerequisite.slug}`
    // Quien llega de otro sitio no ve ningún camino.
    await page.goto(first)
    const bar = page.getByRole('navigation', { name: `El camino del ${dofus.ocre.name}` })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(bar).toHaveCount(0)

    await page.goto(url)
    await page.locator('#m1').getByRole('link', { name: dofus.ocre.torreQuests.own }).click()
    await expect(page).toHaveURL(first)
    await expect(bar).toBeVisible()
    await expect(bar.locator('[aria-current]')).toHaveCount(1)
    const next = page.locator('.fin__next')
    await expect(next).toContainText(`Sigue el camino del ${dofus.ocre.name}`)
    await expect(next).toContainText(dofus.ocre.torreQuests.pair.join(' - '))
    await expect(next).toHaveAttribute('href', `/${seedGuide.slug}`)

    // Las migas devuelven a la guía.
    await page
      .getByRole('navigation', { name: 'Ruta de navegación' })
      .getByRole('link', { name: dofus.ocre.name })
      .click()
    await expect(page).toHaveURL(new RegExp(`${url}(#|$)`))
    await expect(page.getByRole('heading', { level: 1, name: dofus.ocre.name })).toBeVisible()
  })

  // WCAG 2.4.7: en una fila con varias guías el enlace no cubre la fila (sin ::after), así que
  // el anillo de foco lo lleva el propio enlace.
  test('cada enlace de una fila con varias guías enseña el foco del teclado', async ({ page }) => {
    await page.goto(url)
    const link = page.locator('#m2').getByRole('link', { name: dofus.ocre.torreQuests.pair[0]! })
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

  test('Necesitarás: el objeto copia su nombre para buscarlo en el juego, y la nota va detrás', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const needs = page.getByRole('region', { name: 'Necesitarás' })
    const rows = needs.getByRole('listitem')
    // La mazmorra, los objetos y la nota de Torre, aunque la escriba en medio.
    await expect(rows).toHaveCount(1 + dofus.ocre.needsItems.length + 1)
    await expect(rows.last()).toContainText(dofus.ocre.needsNote)
    await expect(rows.last()).toContainText(dofus.ocre.needsNoteMore)
    const [item] = dofus.ocre.needsItems
    await needs.getByRole('button', { name: `Copiar ${item!.name}` }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(item!.name)
  })

  test('Necesitarás: cada mazmorra lleva el jefe que nombra, o el icono de mazmorra', async ({
    page,
  }) => {
    await page.goto(`/${dofus.dofawa.slug}`)
    const needs = page.getByRole('region', { name: 'Necesitarás' })
    const [kumijo, generic] = dofus.dofawa.needsDungeons
    const row = (text: string) => needs.getByRole('listitem').filter({ hasText: text })
    // La nota de Torre, con su cantidad en negrita; a su lado, el jefe de la Casa de los
    // Espíritus.
    const named = row('Mazmorra Kumijo')
    await expect(named).toHaveText(kumijo!.replace(' x ', ' × '))
    await expect(named.locator('b')).toHaveText('1 ×')
    await expect(named.locator('img')).toHaveAttribute('src', /\/api\/media\/file\//)
    await expectImageLoaded(named.locator('img'))
    await expect(row(generic!).locator('img')).toHaveAttribute(
      'src',
      '/img/game/jefes/crunchidor.webp',
    )
    await expect(row(dofus.dofawa.needsCombat).locator('img')).toHaveCount(1)
  })

  for (const [name, width, height] of [
    ['el escritorio', 1440, 900],
    ['el móvil', 390, 844],
  ] as const) {
    test(`en ${name} la barra lleva a cada parada, al huevo y a lo que hace falta`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(url)
      const bar = page.getByRole('navigation', { name: 'Paradas del camino' })
      if (width < 1024) {
        // En el móvil sale al echar a andar.
        await expect(bar).toBeHidden()
        await page.locator('#p1').scrollIntoViewIfNeeded()
        await page.mouse.wheel(0, 500)
      }
      await bar.getByRole('link', { name: dofus.ocre.looseTitle }).click()
      await expect(page.locator('#p2')).toBeInViewport()
      await expect(bar.locator('[aria-current="step"]')).toHaveCount(1)

      await bar.getByRole('button', { name: 'Necesitarás' }).click()
      const panel = page.getByRole('dialog', { name: 'Necesitarás' })
      await expect(panel.getByText(dofus.ocre.needsNote)).toBeVisible()
      await expect(
        panel.getByRole('button', { name: `Copiar ${dofus.ocre.needsItems[0]!.name}` }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      await bar.locator('a[href="#fin"]').click()
      const end = page.getByRole('region', { name: `Tu ${dofus.ocre.name}` })
      await expect(end).toBeInViewport()
      await expect(end.getByRole('link', { name: dofus.dofawa.name })).toHaveAttribute(
        'href',
        `/${dofus.dofawa.slug}`,
      )
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    })
  }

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

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false })
    test('se lee entera, del nombre al huevo', async ({ page }) => {
      await page.goto(url)
      await expect(page.getByRole('heading', { level: 1, name: dofus.ocre.name })).toBeVisible()
      await expect(page.locator('#m1').getByRole('link')).toBeVisible()
      await expect(
        page.getByRole('region', { name: 'Necesitarás' }).getByText(dofus.ocre.needsNote),
      ).toBeVisible()
      await expect(page.getByRole('heading', { name: `Tu ${dofus.ocre.name}` })).toBeVisible()
    })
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
