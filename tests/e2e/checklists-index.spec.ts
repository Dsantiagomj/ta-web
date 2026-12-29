import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

import { MODES } from '../../src/lib/theme/theme.ts'
import { seedCards } from './seed/checklist-cards.ts'
import { seedChecklists } from './seed/checklists.ts'
import { indexChecklists as cl } from './seed/checklists-index.ts'
import { seedDofus } from './seed/dofus-guides.ts'
import { seedGuide } from './seed/guides.ts'

// El índice /checklists y las checklists del menú, sobre las que siembra scripts/seed-e2e.ts
// (tests/e2e/seed/checklists-index.ts): todo sale de la colección checklists.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function axe(page: Page, selector?: string) {
  const builder = new AxeBuilder({ page }).withTags(WCAG)
  const results = await (selector ? builder.include(selector) : builder).analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
}

/**
 * Sigue un enlace a una checklist Publicada y comprueba que su página responde 200 y es la
 * suya (su h1).
 */
/** Dofus de los Hielos: la Publicada entre las tres primeras del menú (Silvestre, Ocre, Hielos). */
const menuPublished = {
  slug: seedChecklists.hielos.slug,
  name: seedChecklists.hielos.name,
  title: new RegExp(seedChecklists.hielos.name),
}

async function followToChecklist(
  page: Page,
  link: Locator,
  target: { slug: string; title: string | RegExp } = cl.published,
) {
  const href = await link.getAttribute('href')
  expect(href).toBe(`/${target.slug}`)
  const response = page.waitForResponse(
    (r) => r.request().isNavigationRequest() && new URL(r.url()).pathname === href,
  )
  await link.click()
  expect((await response).status()).toBe(200)
  await expect(page).toHaveURL(new RegExp(`${href}$`))
  await expect(page.getByRole('heading', { level: 1, name: target.title })).toBeVisible()
}

/** Espera a la isla de la cabecera: sin ella, los paneles no se abren. */
async function ready(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

test.describe('índice de las checklists', () => {
  test('el título y un cartel por checklist publicada, en el orden de Torre (Ocre 2, Nebuloso 3, Jyfus 4), con la «???» al final', async ({
    page,
  }) => {
    const response = await page.goto('/checklists')
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: 'Checklists' })).toBeVisible()
    // Ninguna cifra en el título ni en la entradilla.
    await expect(page.locator('.ck-hero')).not.toContainText(/\d/)

    const grid = page.locator('[data-checklist-grid]')
    const names = await grid.locator('.poster__name').allTextContents()
    const order = [cl.legacy.name, cl.published.name, cl.preparing.name].map((name) =>
      names.indexOf(name),
    )
    expect(order.every((i) => i >= 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    // El borrador no sale; la «???» va la última.
    expect(names).not.toContain(cl.draft.name)
    expect(names.at(-1)).toBe(seedCards.teaser.text)

    // La Publicada abre su página del sitio. Solo el nombre: sin la frase de Torre.
    const published = grid.getByRole('link', { name: new RegExp(cl.published.name) })
    await expect(published).toHaveAttribute('href', `/${cl.published.slug}`)
    await expect(published).not.toContainText(cl.published.description)
    await expect(published).not.toContainText('En preparación')
  })

  test('el cartel lleva la escena y el PNJ de su ficha, con su encuadre, y el huevo de su Dofus', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const poster = page.getByRole('link', { name: new RegExp(cl.published.name) })
    for (const part of ['.poster__art img', '.poster__npc img', '.poster__egg img']) {
      const img = poster.locator(part)
      await img.scrollIntoViewIfNeeded()
      await expect
        .poll(() => img.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
        .toBeGreaterThan(0)
    }
    const { npcHeight, npcRight, npcTop } = seedCards.npcFit
    await expect(poster.locator('.poster__npc')).toHaveAttribute(
      'style',
      `--npc-h:${npcHeight}%;--npc-r:${npcRight}%;--npc-t:${npcTop}%`,
    )
  })

  test('el huevo y el color salen de la guía de su Dofus; el color de la ficha gana', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const ocre = page.getByRole('link', { name: new RegExp(cl.legacy.name) })
    await expect(ocre).toHaveAttribute('style', new RegExp(`--egg:${seedDofus.ocre.color}`))
    const egg = ocre.locator('.poster__egg img')
    await egg.scrollIntoViewIfNeeded()
    await expect
      .poll(() => egg.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
      .toBeGreaterThan(0)
    const nebuloso = page.getByRole('link', { name: new RegExp(cl.published.name) })
    await expect(nebuloso).toHaveAttribute('style', new RegExp(`--egg:${seedCards.nebulosoColor}`))
  })

  test('con la guía de su Dofus en borrador, el cartel va sin huevo ni color', async ({ page }) => {
    await page.goto('/checklists')
    const hielos = page.getByRole('link', { name: new RegExp(seedCards.hielosGuide.name) })
    await expect(hielos).toBeVisible()
    await expect(hielos.locator('.poster__egg')).toHaveCount(0)
    expect((await hielos.getAttribute('style')) ?? '').not.toContain(seedCards.hielosGuide.color)
  })

  test('una Publicada lleva a su página, que responde', async ({ page }) => {
    await page.goto('/checklists')
    await followToChecklist(
      page,
      page
        .locator('[data-checklist-grid]')
        .getByRole('link', { name: new RegExp(cl.published.name) }),
    )
  })

  test('una En preparación con su checklist antigua la enlaza como un cartel más, sin avisos', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const legacy = page.getByRole('link', { name: new RegExp(cl.legacy.name) })
    await expect(legacy).toHaveAttribute('href', cl.legacy.legacyHref)
    await expect(legacy).not.toContainText('En preparación')
    await expect(legacy).not.toContainText('web anterior')
    await expect(legacy.locator('[data-poster-progress]')).toHaveCount(0)
    // El huevo sale de la guía de su Dofus y carga.
    const egg = legacy.locator('.poster__egg img')
    await egg.scrollIntoViewIfNeeded()
    await expect
      .poll(() => egg.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
      .toBeGreaterThan(0)
  })

  test('una En preparación sin checklist antigua sale apagada, sin enlace, con su píldora', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const card = page.locator('.poster', { hasText: cl.preparing.name })
    await expect(card).toHaveAttribute('aria-disabled', 'true')
    await expect(card.locator('.poster__badge')).toHaveText('En preparación')
    await expect(page.getByRole('link', { name: new RegExp(cl.preparing.name) })).toHaveCount(0)
  })

  test('la «???» no enlaza ni se inclina, con su etiqueta y su texto del panel', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const soon = page.locator('.poster--soon')
    await expect(soon.locator('.poster__badge')).toHaveText(seedCards.teaser.label)
    await expect(soon.locator('.poster__name')).toHaveText(seedCards.teaser.text)
    await expect(soon.locator('a')).toHaveCount(0)
    await expect(soon).not.toHaveAttribute('data-tilt')
  })

  // Sin hueco bajo los carteles: el índice mide lo que ocupa y el pie va justo después (antes
  // ocupaba la pantalla entera y en escritorio dejaba un hueco oscuro bajo la fila).
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`el pie sigue a los carteles sin un hueco a ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/checklists')
      const rowBottom = await page
        .locator('[data-checklist-grid]')
        .evaluate((el) => el.getBoundingClientRect().bottom)
      const footerTop = await page
        .locator('footer')
        .first()
        .evaluate((el) => el.getBoundingClientRect().top)
      // El margen inferior del índice, unos 48px.
      expect(footerTop - rowBottom).toBeGreaterThanOrEqual(0)
      expect(footerTop - rowBottom).toBeLessThan(80)
    })
  }

  // El LCP (DESIGN.md, Performance budgets). En un móvil el pie entra en la primera pantalla y
  // la cara de Torre, diferida, llega tarde. Se ve más pequeña que el huevo de un cartel o la
  // entradilla, pero con un `filter` Chrome la contaba como un recuadro mayor y pasaba a ser el
  // LCP (3,6 s en Lighthouse CI). Su sombra es un degradado detrás, sin `filter`. Tampoco el zaap,
  // que entra con un fundido. El título del pie sí puede serlo: es texto y sale con la primera
  // pintura.
  test('ninguna imagen del pie es el LCP en el móvil de Lighthouse', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 412, height: 823 },
      deviceScaleFactor: 1.75,
      isMobile: true,
    })
    try {
      const page = await context.newPage()
      // El zaap llega tarde, como con la red del móvil.
      await page.route('**/img/inicio/zaap-*.avif', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000))
        await route.continue()
      })
      await page.addInitScript(() => {
        const w = window as unknown as { lcp: Element[] }
        w.lcp = []
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as LargestContentfulPaint[]) {
            if (entry.element) w.lcp.push(entry.element)
          }
        }).observe({ type: 'largest-contentful-paint', buffered: true })
      })
      await page.goto('/checklists', { waitUntil: 'networkidle' })
      const face = page.locator('footer .ft-torre__face')
      await expect(face).toHaveJSProperty('complete', true)
      // Con su fundido acabado: si contara, ya sería el último.
      await expect(page.locator('.hand__map')).toHaveCSS('opacity', '1')
      const last = await page.evaluate(() => {
        const lcp = (window as unknown as { lcp: Element[] }).lcp
        const element = lcp.at(-1)
        return element && { image: !!element.closest('footer img'), html: element.outerHTML }
      })
      expect(last).toBeTruthy()
      expect(last && last.image, `LCP: ${last && last.html}`).toBe(false)
      // Lo que lo hace posible: ningún `filter` en la imagen.
      await expect(face).toHaveCSS('filter', 'none')
    } finally {
      await context.close()
    }
  })

  test('los dos primeros carteles cargan su escena y su huevo con prioridad, sin diferir', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const priority = page.locator(
      '[data-checklist-grid] > li:nth-child(-n+2) :is(.poster__art, .poster__egg) img',
    )
    for (const img of await priority.all()) {
      await expect(img).toHaveAttribute('fetchpriority', 'high')
      await expect(img).not.toHaveAttribute('loading', 'lazy')
    }
    expect(await priority.count()).toBeGreaterThan(0)
    const later = page.locator('[data-checklist-grid] > li:nth-child(n+3) .poster__art img')
    for (const img of await later.all()) await expect(img).toHaveAttribute('loading', 'lazy')
  })

  test.describe('con el ratón', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('el cartel se inclina hacia el puntero y vuelve al salir', async ({ page }) => {
      await page.goto('/checklists')
      const poster = page.getByRole('link', { name: new RegExp(cl.published.name) })
      await poster.scrollIntoViewIfNeeded()
      const box = (await poster.boundingBox())!
      await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1)
      await expect(poster).toHaveClass(/is-tilted/)
      await expect(poster).toHaveAttribute('style', /rotateY\(\d/)
      await page.mouse.move(0, 0)
      await expect(poster).not.toHaveClass(/is-tilted/)
    })

    test('con movimiento reducido no se inclina', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/checklists')
      const poster = page.getByRole('link', { name: new RegExp(cl.published.name) })
      await poster.scrollIntoViewIfNeeded()
      const box = (await poster.boundingBox())!
      await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1)
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.2)
      await expect(poster).not.toHaveClass(/is-tilted/)
    })
  })

  test('el porcentaje del navegador sale en su cartel después de marcar un paso', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const ring = page.locator(`[data-poster-progress="${cl.published.slug}"]`)
    // Sin nada marcado no se enseña nada, ni un 0 %.
    await expect(ring).toBeHidden()

    await page.goto(`/${cl.published.slug}`)
    await page
      .locator('article#paso-1 .ck-q', {
        has: page.locator('.ck-q__t', { hasText: seedGuide.title }),
      })
      .locator('[data-q-hit]')
      .click()
    const pct = page.locator('[data-ck-pct]').first()
    await expect(pct).not.toHaveText('0 %')
    const expected = (await pct.textContent())!.trim()

    await page.goto('/checklists')
    await expect(ring).toBeVisible()
    await expect(ring).toContainText(expected)
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.goto('/checklists')
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      expect(await axe(page)).toEqual([])
    })
  }
})

test.describe('checklists en el menú', () => {
  test.describe('escritorio', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('el panel de Checklists lista las tres primeras checklists y lleva a su índice', async ({
      page,
    }) => {
      await ready(page, '/')
      await page
        .getByRole('navigation', { name: 'Principal' })
        .getByRole('button', { name: 'Checklists', exact: true })
        .click()
      const panel = page.locator('#menu-checklists')
      // Las tres primeras del menú (por orden y nombre): Silvestre, Almas del Ocre e Hielos.
      await expect(panel.locator('.chk > li')).toHaveCount(3)
      await expect(
        panel.getByRole('link', { name: new RegExp(menuPublished.name) }),
      ).toHaveAttribute('href', `/${menuPublished.slug}`)
      await expect(panel.getByRole('link', { name: new RegExp(cl.legacy.name) })).toHaveAttribute(
        'href',
        cl.legacy.legacyHref,
      )
      // El lector de pantalla oye que abre la web anterior.
      await expect(
        panel.getByRole('link', {
          name: /Almas del Ocre \(en preparación: se abre en la web anterior\)/,
        }),
      ).toHaveCount(1)
      // Nebuloso y Jyfus van después: solo en el índice.
      await expect(panel).not.toContainText(cl.published.name)
      await expect(panel).not.toContainText(cl.preparing.name)
      expect(await axe(page, '#menu-checklists')).toEqual([])

      await panel.getByRole('link', { name: 'Ver todas las checklists' }).click()
      await expect(page).toHaveURL(/\/checklists$/)
      await expect(page.getByRole('heading', { level: 1, name: 'Checklists' })).toBeVisible()
    })

    test('una Publicada del panel lleva a su página, que responde', async ({ page }) => {
      await ready(page, '/')
      await page
        .getByRole('navigation', { name: 'Principal' })
        .getByRole('button', { name: 'Checklists', exact: true })
        .click()
      await followToChecklist(
        page,
        page
          .locator('#menu-checklists')
          .getByRole('link', { name: new RegExp(menuPublished.name) }),
        menuPublished,
      )
    })

    test('el pie lleva Checklists al índice del sitio', async ({ page }) => {
      await page.goto('/')
      const card = page.getByRole('contentinfo').getByRole('link', { name: /^Checklists/ })
      await expect(card).toHaveAttribute('href', '/checklists')
    })
  })

  test.describe('móvil', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('el menú del móvil lista las tres primeras checklists y lleva a su índice', async ({
      page,
    }) => {
      await ready(page, '/')
      await page.getByRole('button', { name: 'Menú' }).click()
      const sheet = page.getByRole('dialog', { name: 'Menú' })
      await sheet.getByRole('button', { name: /^Checklists/ }).click()
      await expect(sheet.locator('#sheet-checklists .chk > li')).toHaveCount(3)
      await expect(
        sheet.getByRole('link', { name: new RegExp(menuPublished.name) }),
      ).toHaveAttribute('href', `/${menuPublished.slug}`)
      await expect(sheet).not.toContainText(cl.published.name)
      const all = sheet.getByRole('link', { name: 'Ver todas las checklists' })
      await expect(all).toHaveAttribute('href', '/checklists')
      expect(await axe(page, '#site-sheet')).toEqual([])
    })
  })
})

test('lo que piden los carteles lleva el nombre de cada checklist, para el diálogo de importar (UX-14)', async ({
  request,
}) => {
  const response = await request.get('/api/checklists/poster-progress')
  expect(response.ok()).toBe(true)
  const models = (await response.json()) as { slug: string; name?: string }[]
  const names = Object.fromEntries(models.map((model) => [model.slug, model.name]))
  expect(names[seedChecklists.nebuloso.slug]).toBe(seedChecklists.nebuloso.name)
  expect(names[seedChecklists.hielos.slug]).toBe(seedChecklists.hielos.name)
})
