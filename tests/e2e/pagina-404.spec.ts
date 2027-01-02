import { gzipSync } from 'node:zlib'

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { expectFilledButton } from './filled-button'
import { formatDefects, lintLayout } from './layout-lint'
import { seedChecklists } from './seed/checklists.ts'
import { seedGuide } from './seed/guides.ts'

// La 404 (SA-18; DESIGN.md, Layout: Error pages): quien llega por un enlace roto puede buscar lo
// que quería, también sin JavaScript, o entrar por un índice.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const PATH = '/no-hay-nada-aqui'

test('es un 404 que no se guarda ni se indexa, venga de la ruta que venga', async ({ request }) => {
  // Una dirección desconocida y una inventada bajo una ruta propia: la misma página, pintada en
  // el servidor.
  for (const path of [PATH, '/a/b/c', '/checklists/no-hay', '/premium/no-hay', '/cuenta/no-hay']) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(404)
    expect(response.headers()['cache-control'], path).not.toMatch(/s-maxage|public/)
    expect(response.headers()['x-nextjs-cache'], path).toBeUndefined()
    const html = await response.text()
    expect(html, path).toMatch(/<meta name="robots" content="noindex/)
    expect(html, path).toContain('<title>Página no encontrada</title>')
    // En el HTML, no en los datos que pinta el navegador.
    expect(html, path).toMatch(/<form[^>]*action="\/buscar"/)
  }
})

test('sin JavaScript se busca desde ella y se entra en los índices', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
  const page = await context.newPage()
  await page.goto(PATH)
  const main = page.locator('main')
  for (const [name, href] of [
    ['Misiones y logros', '/metalogros'],
    ['Dofus', '/guias-dofus'],
    ['Checklists', '/checklists'],
    ['Volver a la portada', '/'],
  ]) {
    await expect(main.getByRole('link', { name, exact: true })).toHaveAttribute('href', href)
  }
  await main.getByRole('searchbox').fill('seis pies')
  await main.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page).toHaveURL(/\/buscar\?q=seis(\+|%20)pies$/)
  await expect(
    page.locator('main').getByRole('link').filter({ hasText: seedGuide.title }),
  ).toBeVisible()
  await context.close()
})

// Estas llegan vacías y las pinta el navegador: Next no sabe pintar en el servidor el
// not-found.tsx de una página que lanza notFound() (AGENTS.md, Loading and error boundaries).
for (const path of ['/compacto/no-hay-nada', '/vista-previa/no-hay-nada']) {
  test(`la 404 que lanza una página es la misma: ${path}`, async ({ page }) => {
    const main = page.locator('main')
    const links = () =>
      main.getByRole('link').evaluateAll((all) => all.map((el) => el.getAttribute('href')))
    await page.goto(PATH)
    const text = await main.innerText()
    const hrefs = await links()

    const response = await page.goto(path)
    expect(response?.status()).toBe(404)
    await expect(main.getByRole('searchbox')).toBeVisible()
    expect(await main.innerText()).toBe(text)
    expect(await links()).toEqual(hrefs)
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.getByRole('contentinfo')).toBeVisible()

    await main.getByRole('searchbox').fill('seis pies')
    await main.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(page).toHaveURL(/\/buscar\?q=seis(\+|%20)pies$/)
  })
}

test('«Buscar» es el botón principal y no trae más JavaScript que una guía', async ({
  page,
  request,
}) => {
  await page.goto(PATH)
  // Va dentro de la barra, que ya redondea por fuera: su radio es el de dentro.
  await expectFilledButton(page.locator('main').getByRole('button', { name: 'Buscar' }), {
    radius: 0.5,
  })
  await expect(page.getByRole('link', { name: 'Volver a la portada' })).toHaveAttribute(
    'data-variant',
    'secondary',
  )
  // Por peso y no por nombre: Next reparte su propio código en otros archivos para esta página.
  const weight = async (path: string) => {
    const html = await (await request.get(path)).text()
    const files = new Set(
      [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]!),
    )
    expect(files.size).toBeGreaterThan(0)
    const bodies = await Promise.all([...files].map(async (src) => (await request.get(src)).body()))
    return bodies.reduce((total, body) => total + gzipSync(body).length, 0)
  }
  expect(await weight(PATH)).toBeLessThanOrEqual(await weight(`/${seedGuide.slug}`))
})

test('con la búsqueda de la cabecera abierta, ningún id se repite', async ({ page }) => {
  await page.goto(PATH)
  // El atajo lo escucha la isla de la cabecera, que avisa cuando está.
  await expect(page.locator('[data-site-header][data-ready]')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Ir a' })).toBeVisible()
  const ids = await page.locator('[id]').evaluateAll((all) => all.map((el) => el.id))
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
})

for (const mode of ['dark', 'light'] as const) {
  test(`pasa axe y la maquetación en Amakna ${mode}`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
    await page.goto(PATH)
    const results = await new AxeBuilder({ page }).include('main').withTags(WCAG).analyze()
    expect(results.violations.map(({ id, nodes }) => ({ id, n: nodes.length }))).toEqual([])
    for (const width of [390, 768, 1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      const defects = await lintLayout(page)
      expect(defects, `${width}px\n${formatDefects(defects)}`).toEqual([])
    }
  })
}

// Next contesta casi vacío cuando una página lanza su 404 o un error, y el navegador pinta el resto:
// los scripts que pinta así no corren solos.
test('la 404 que lanza una página respeta el modo y el tema de quien la ve', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'ta-mode', value: 'light', url: baseURL! },
    { name: 'ta-theme', value: 'arcano', url: baseURL! },
  ])
  expect((await page.goto(`/${seedChecklists.nebuloso.slug}/paso/999`))?.status()).toBe(404)
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-js', '')
  await expect(html).toHaveAttribute('data-mode', 'light')
  await expect(html).toHaveAttribute('data-theme', 'arcano')
  // El interruptor de la cabecera también lo sabe.
  await expect(page.locator('[data-theme-picker]')).toHaveAttribute('data-current-mode', 'light')
})
