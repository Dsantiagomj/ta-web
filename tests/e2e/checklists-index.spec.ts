import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

import { MODES } from '../../src/lib/theme/theme.ts'
import { expectImageLoaded } from './images.ts'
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

/** Dofus de los Hielos: la Publicada entre las tres primeras del menú (Silvestre, Ocre, Hielos). */
const menuPublished = {
  slug: seedChecklists.hielos.slug,
  name: seedChecklists.hielos.name,
  title: new RegExp(seedChecklists.hielos.name),
}

/**
 * Sigue un enlace a una checklist Publicada y comprueba que su página responde 200 y es la
 * suya (su h1).
 */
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

/** La ventana de una checklist, por su slug. */
const windowOf = (page: Page, slug: string) => page.locator(`[data-window="${slug}"]`)
/** Pone el ratón en lo que asoma de una cerrada: el resto lo tapa la siguiente. */
const hoverClosed = (window: Locator) => window.locator('.vt__name b').hover()

test.describe('índice de las checklists', () => {
  test('el título y una ventana por checklist publicada, en el orden de la portada y luego el de Torre, con la «???» al final', async ({
    page,
  }) => {
    const response = await page.goto('/checklists')
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: 'Checklists' })).toBeVisible()
    // Ninguna cifra en el título ni en la entradilla.
    await expect(page.locator('.ck-hero')).not.toContainText(/\d/)

    const list = page.getByRole('list', { name: 'Checklists', exact: true })
    const names = await list.locator('.vt__name b').allTextContents()
    expect(names.slice(0, 5)).toEqual([
      'Dofus Silvestre',
      'Rush de todos los Dofus',
      'Dofus de los Hielos',
      'Dofus Ocre',
      'Dofus Nebuloso',
    ])
    // Las que no están en la portada, con el nombre del panel. El borrador no sale.
    expect(names).toContain(cl.preparing.name)
    expect(names).not.toContain(cl.draft.name)
    expect(names.at(-1)).toBe(seedCards.teaser.text)
  })

  test('cada ventana lleva su personaje y su sitio, que cargan', async ({ page }) => {
    await page.goto('/checklists')
    for (const slug of [cl.published.slug, cl.legacy.slug]) {
      await expectImageLoaded(windowOf(page, slug).locator('.vt__art img'))
      await expectImageLoaded(windowOf(page, slug).locator('.vt__who img'))
    }
  })

  test('una Publicada lleva a su página, que responde', async ({ page }) => {
    await page.goto('/checklists')
    const window = windowOf(page, cl.published.slug)
    await hoverClosed(window)
    await expect(window).toHaveClass(/is-on/)
    await followToChecklist(page, window.getByRole('link'))
  })

  test('una En preparación con su checklist antigua la enlaza como una más, sin avisos', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const legacy = windowOf(page, cl.legacy.slug)
    await expect(legacy.getByRole('link')).toHaveAttribute('href', cl.legacy.legacyHref)
    await expect(legacy).not.toContainText('En preparación')
    await expect(legacy).not.toContainText('web anterior')
    await expect(legacy.locator('[data-poster-progress]')).toHaveCount(0)
  })

  test('una En preparación sin checklist antigua sale apagada, sin enlace, y lo dice', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const off = page.locator('.vt__p--off', { hasText: cl.preparing.name })
    await expect(off.locator('[aria-disabled="true"]')).toContainText('En preparación')
    await expect(off.getByRole('link')).toHaveCount(0)
  })

  test('la «???» no enlaza, con su etiqueta y su texto del panel', async ({ page }) => {
    await page.goto('/checklists')
    const soon = page.locator('.vt__p--soon')
    await expect(soon).toContainText(seedCards.teaser.label)
    await expect(soon).toContainText(seedCards.teaser.text)
    await expect(soon.getByRole('link')).toHaveCount(0)
  })

  // El LCP (DESIGN.md, Performance budgets). En un móvil el pie entra en la primera pantalla y
  // la cara de Torre, diferida, llega tarde. Se ve más pequeña que el paisaje de una ventana o
  // la entradilla, pero con un `filter` Chrome la contaba como un recuadro mayor y pasaba a ser el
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

  test('la ventana abierta carga su paisaje y su personaje con prioridad; las demás, en diferido', async ({
    page,
  }) => {
    await page.goto('/checklists')
    for (const part of ['.vt__art img', '.vt__who img']) {
      const [first, ...rest] = await page.locator(`[data-windows] ${part}`).all()
      await expect(first!).toHaveAttribute('fetchpriority', 'high')
      for (const img of rest) await expect(img).toHaveAttribute('loading', 'lazy')
    }
  })

  test.describe('en el escritorio', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('con el ratón encima, o con el foco, se abre la suya y se cierra la otra', async ({
      page,
    }) => {
      await page.goto('/checklists')
      const first = page.locator('[data-window]').first()
      await expect(first).toHaveClass(/is-on/)
      const nebuloso = windowOf(page, cl.published.slug)
      await expect(nebuloso.locator('.vt__txt')).toBeHidden()
      await hoverClosed(nebuloso)
      await expect(nebuloso).toHaveClass(/is-on/)
      await expect(nebuloso.locator('.vt__txt')).toBeVisible()
      await expect(first).not.toHaveClass(/is-on/)
      await expect(first.locator('.vt__txt')).toBeHidden()
      await first.getByRole('link').focus()
      await expect(first).toHaveClass(/is-on/)
    })

    test('abrir una no mueve la página', async ({ page }) => {
      await page.goto('/checklists')
      const height = () => page.evaluate(() => document.documentElement.scrollHeight)
      const before = await height()
      const nebuloso = windowOf(page, cl.published.slug)
      await hoverClosed(nebuloso)
      await expect(nebuloso.locator('.vt__txt')).toBeVisible()
      expect(await height()).toBe(before)
    })
  })

  test.describe('en el móvil', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('el primer toque abre la ventana y el segundo entra', async ({ page }) => {
      await page.goto('/checklists')
      const hielos = windowOf(page, menuPublished.slug)
      await hielos.locator('.vt__name').tap()
      await expect(hielos).toHaveClass(/is-on/)
      await expect(page).toHaveURL(/\/checklists$/)
      await hielos.locator('.vt__go').first().tap()
      await expect(page).toHaveURL(new RegExp(`/${menuPublished.slug}$`))
    })

    test('no se desborda hacia los lados', async ({ page }) => {
      await page.goto('/checklists')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    })
  })

  test('al elegir un Dofus salen las checklists que lo dan, y cada una lleva a su paso', async ({
    page,
  }) => {
    await page.goto('/checklists')
    const finder = page.locator('[data-finder]')
    const eggs = finder.getByRole('button')
    await expect(finder.getByRole('button', { pressed: true })).toHaveCount(1)
    await expectImageLoaded(finder.locator('.is-in img').first())
    // El rush da el Dofawa en su primer paso y ninguna otra lo da.
    await eggs.and(page.getByTitle(seedDofus.dofawa.name)).click()
    await expect(finder.getByRole('status')).toHaveText(seedDofus.dofawa.name)
    const people = finder.locator('.is-in').getByRole('link')
    await expect(people).toHaveCount(1)
    await expect(people).toHaveAttribute('href', `/${seedChecklists.rush.slug}#paso-1`)
    await people.click()
    await expect(page).toHaveURL(new RegExp(`/${seedChecklists.rush.slug}#paso-1$`))
  })

  test('sin JavaScript queda abierta la primera y las demás son enlaces', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    try {
      const page = await context.newPage()
      await page.goto('/checklists')
      await expect(page.locator('[data-window]').first().locator('.vt__txt')).toBeVisible()
      await windowOf(page, cl.published.slug).locator('.vt__name b').click()
      await expect(page).toHaveURL(new RegExp(`/${cl.published.slug}$`))
    } finally {
      await context.close()
    }
  })

  test('después de marcar un paso, se abre esa ventana y dice por dónde vas', async ({ page }) => {
    await page.goto('/checklists')
    const window = windowOf(page, cl.published.slug)
    // Sin nada marcado no se enseña nada, ni un 0 %.
    await expect(window.locator('[data-poster-progress]')).toBeHidden()
    await expect(window.locator('[data-short-pct]')).toBeHidden()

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
    await expect(window).toHaveClass(/is-on/)
    await expect(window.locator('[data-poster-pct]')).toHaveText(expected)
    await expect(window.locator('[data-at]')).toHaveText(/^Vas por el paso \d+: ./)
    await expect(window.getByRole('link')).toContainText(/Seguir en el paso \d+/)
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

    test('la escena de Checklists enseña su reparto y lleva a su índice', async ({ page }) => {
      await ready(page, '/')
      await page
        .getByRole('navigation', { name: 'Principal' })
        .getByRole('button', { name: 'Checklists', exact: true })
        .click()
      const panel = page.locator('#menu-checklists')
      // El reparto de la portada, en su orden: solo las que tienen enlace.
      await expect(panel.locator('.sc-cast b')).toHaveText([
        /^Dofus Silvestre/,
        'Rush de todos los Dofus',
        'Dofus de los Hielos',
        /^Dofus Ocre/,
        'Dofus Nebuloso',
      ])
      await expect(
        panel.getByRole('link', { name: new RegExp(menuPublished.name) }),
      ).toHaveAttribute('href', `/${menuPublished.slug}`)
      // El lector de pantalla oye que abre la web anterior.
      await expect(
        panel.getByRole('link', {
          name: 'Dofus Ocre (en preparación: se abre en la web anterior)',
        }),
      ).toHaveAttribute('href', cl.legacy.legacyHref)
      // Una que no está en el reparto, solo en el índice.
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

    test('el menú del móvil enseña el mismo reparto y lleva al índice', async ({ page }) => {
      await ready(page, '/')
      await page.getByRole('button', { name: 'Menú' }).click()
      const sheet = page.getByRole('dialog', { name: 'Menú' })
      await sheet.getByRole('button', { name: /^Checklists/ }).click()
      await expect(sheet.locator('#sheet-checklists .sc-cast > li')).toHaveCount(5)
      await expect(
        sheet.getByRole('link', { name: new RegExp(menuPublished.name) }),
      ).toHaveAttribute('href', `/${menuPublished.slug}`)
      const all = sheet.getByRole('link', { name: 'Ver todas las checklists' })
      await expect(all).toHaveAttribute('href', '/checklists')
      expect(await axe(page, '#site-sheet')).toEqual([])
    })
  })
})

test('lo que piden las ventanas lleva el nombre de cada checklist, para el diálogo de importar (UX-14)', async ({
  request,
}) => {
  const response = await request.get('/api/checklists/poster-progress')
  expect(response.ok()).toBe(true)
  const models = (await response.json()) as { slug: string; name?: string }[]
  const names = Object.fromEntries(models.map((model) => [model.slug, model.name]))
  expect(names[seedChecklists.nebuloso.slug]).toBe(seedChecklists.nebuloso.name)
  expect(names[seedChecklists.hielos.slug]).toBe(seedChecklists.hielos.name)
})
