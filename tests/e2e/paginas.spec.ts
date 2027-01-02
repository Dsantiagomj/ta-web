import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { locationOf } from './location.ts'

import { seedPages } from './seed/pages.ts'

// Las páginas sueltas (backlog B-09, DESIGN.md, Site page), sobre las que siembra
// scripts/seed-e2e.ts: «Emotes» y un emote suyo publicados, el aviso legal En preparación y
// la política de cookies publicada.

const { emotes, emote, notice, cookies, terms } = seedPages

test.describe('página suelta', () => {
  test('pinta las migas, el título y el cuerpo con los bloques de las guías', async ({ page }) => {
    const response = await page.goto(`/${emote.slug}`)
    expect(response?.status()).toBe(200)

    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: emotes.title })).toHaveAttribute(
      'href',
      `/${emotes.slug}`,
    )
    await expect(page.getByRole('heading', { level: 1, name: emote.title })).toBeVisible()
    await expect(page.getByText(emote.intro)).toBeVisible()
    await expect(page.getByRole('img', { name: emote.image.alt })).toBeVisible()
    // El paso con sus coordenadas, que se copian, y el aviso.
    await expect(page.getByText(emote.step)).toBeVisible()
    await expect(page.getByRole('button', { name: '[-5,10], copiar /travel -5,10' })).toBeVisible()
    await expect(page.getByRole('note').getByText(emote.warning)).toBeVisible()
  })

  test('los enlaces de Torre a su web: aquí si el sitio sirve la página, si no, texto sin enlace', async ({
    page,
  }) => {
    await page.goto(`/${emote.slug}`)
    const body = page.locator('main')
    const { served, missing, gone } = emote.links
    // La página existe aquí: el enlace pasa a relativo y se abre en la misma pestaña.
    const here = body.getByRole('link', { name: served.name, exact: true })
    await expect(here).toHaveAttribute('href', `/${emotes.slug}`)
    await expect(here).not.toHaveAttribute('target', '_blank')
    // Sin página aquí, ni redirección conocida, ni lo que responde 410: el texto sin enlace,
    // nunca un enlace muerto (Squarespace es ya este mismo dominio).
    await expect(body.getByRole('link', { name: missing.name, exact: true })).toHaveCount(0)
    await expect(body).toContainText(missing.name)
    await expect(body.getByRole('link', { name: gone.name, exact: true })).toHaveCount(0)
    await expect(body).toContainText(gone.name)
  })

  test('lleva el SEO de Torre, su URL canónica y Open Graph', async ({ page }) => {
    await page.goto(`/${emote.slug}`)
    await expect(page).toHaveTitle(emote.metaTitle)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      emote.metaDescription,
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`/${emote.slug}$`),
    )
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article')
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  })

  test('sin SEO propio, el título de la página y el principio de su texto', async ({ page }) => {
    await page.goto(`/${emotes.slug}`)
    await expect(page).toHaveTitle(emotes.title)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', emotes.intro)
    // Sin página superior, las migas llevan a la portada.
    await expect(
      page
        .getByRole('navigation', { name: 'Ruta de navegación' })
        .getByRole('link', { name: 'Inicio' }),
    ).toHaveAttribute('href', '/')
  })

  test('En preparación lleva a su página de Squarespace', async ({ request }) => {
    const response = await request.get(`/${notice.slug}`, { maxRedirects: 0 })
    expect([307, 308]).toContain(response.status())
    expect(locationOf(response.headers())).toBe(notice.legacyHref)
  })

  test('el pie enlaza la página publicada y, si no, la de Squarespace', async ({ page }) => {
    await page.goto(`/${emotes.slug}`)
    const legal = page.getByRole('navigation', { name: 'Legal' })
    await expect(legal.getByRole('link', { name: 'Aviso legal' })).toHaveAttribute(
      'href',
      notice.legacyHref,
    )
    await expect(legal.getByRole('link', { name: 'Política de cookies' })).toHaveAttribute(
      'href',
      `/${cookies.slug}`,
    )
    await expect(legal.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute(
      'href',
      'https://www.torrentearcano.com/politica-de-privacidad',
    )
  })

  test('la búsqueda de la cabecera encuentra las páginas publicadas', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Buscar en el sitio' })
    await dialog.getByRole('searchbox').fill('señalar')
    await expect(
      dialog.getByRole('region', { name: 'Páginas' }).getByRole('link', { name: emote.title }),
    ).toHaveAttribute('href', `/${emote.slug}`)
    // Lo que está En preparación no se busca.
    await dialog.getByRole('searchbox').fill('aviso legal')
    await expect(dialog.getByRole('region', { name: 'Páginas' })).toHaveCount(0)
  })

  test('el sitemap lista la página publicada y no la En preparación', async ({ request }) => {
    const body = await (await request.get('/sitemap.xml')).text()
    expect(body).toContain(`/${emote.slug}</loc>`)
    expect(body).not.toContain(`/${notice.slug}</loc>`)
  })

  test('pasa axe WCAG 2.2 AA', async ({ page }) => {
    await page.goto(`/${emote.slug}`)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations.map(({ id }) => id)).toEqual([])
  })
})

test.describe('texto legal', () => {
  test('las pestañas llevan de uno a otro, solo a los que se abren aquí', async ({ page }) => {
    await page.goto(`/${cookies.slug}`)
    const tabs = page.getByRole('navigation', { name: 'Páginas legales' })
    await expect(tabs.getByRole('link')).toHaveText(['Términos de uso', 'Cookies'])
    await expect(tabs.getByRole('link', { name: 'Cookies' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await tabs.getByRole('link', { name: 'Términos de uso' }).click()
    await expect(page.getByRole('heading', { level: 1, name: terms.title })).toBeVisible()
    await expect(tabs.getByRole('link', { name: 'Términos de uso' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  test('«En esta página» lleva a cada apartado y marca el que se lee', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/${cookies.slug}`)
    const index = page.getByRole('navigation', { name: 'En esta página' })
    const link = (name: string) => index.getByRole('link', { name })
    await expect(link('Qué son las cookies')).toHaveAttribute('aria-current', 'location')
    await link('Cuáles usamos').click()
    await expect(page.getByRole('heading', { name: cookies.sections[1] })).toBeInViewport()
    await expect(link('Cuáles usamos')).toHaveAttribute('aria-current', 'location')
    await expect(link('Qué son las cookies')).not.toHaveAttribute('aria-current')
    await expect(index).toBeInViewport()
  })

  test('en un teléfono estrecho, la pestaña abierta entra en pantalla', async ({ page }) => {
    await page.setViewportSize({ width: 220, height: 800 })
    await page.goto(`/${cookies.slug}`)
    const tabs = page.getByRole('navigation', { name: 'Páginas legales' })
    await expect(tabs.getByRole('link', { name: 'Cookies' })).toBeInViewport({ ratio: 1 })
  })

  test('en el teléfono, «En esta página» se despliega bajo el título', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/${cookies.slug}`)
    await expect(page.getByRole('navigation', { name: 'En esta página' })).toBeHidden()
    const fold = page.locator('main details')
    await fold.getByText('En esta página').click()
    await fold.getByRole('link', { name: 'Cómo borrarlas' }).click()
    await expect(page.getByRole('heading', { name: cookies.sections[2] })).toBeInViewport()
  })

  test('pasa axe WCAG 2.2 AA', async ({ page }) => {
    await page.goto(`/${cookies.slug}`)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations).toEqual([])
  })
})
