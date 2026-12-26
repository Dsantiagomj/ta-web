import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { removeTraders, trader } from './fixtures/cuentas-intercambios'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { scriptKb, scripts } from './fixtures/peso'
import { formatDefects, lintLayout } from './layout-lint.ts'
import { indexChecklists } from './seed/checklists-index'

// /tablero y /intercambios sin cuenta (AU-32; DESIGN.md, Community landings): qué es cada página y un
// ejemplo, sin nada de nadie. Un servidor del juego propio: la base se comparte.
const QUEST = '1976'
const PAGES = [
  { path: '/tablero', title: 'Tablero', sample: 'Ejemplo del tablero' },
  { path: '/intercambios', title: 'Intercambio de almas', sample: 'Ejemplo de los intercambios' },
]

test.afterEach(async ({ playwright }) => {
  await removePublished(playwright)
  await removeTraders()
})

/** Quieta: axe mide el color con la opacidad del momento. */
const still = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity)
      .every((one) => one.playState !== 'running'),
  )

test('sin cuenta no llega nada de nadie, ni en la página ni en la API', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const kiwi = { name: 'Quilombera', server: 'Tylezia', gender: 'f', breedId: 8 }
  const { id } = await publish(playwright, browser, kiwi, { ref: QUEST, body: 'Zarpamos a las 9.' })
  const [boss] = indexChecklists.souls.monsters
  const lin = await trader(playwright, browser, {
    character: { name: 'Trocadora', server: 'Tylezia', gender: 'f', breedId: 4 },
    souls: { [boss.dofusId]: 3 },
  })

  const visitor = await newClient(playwright)
  const real = [kiwi.name, id, 'Zarpamos a las 9.', 'Trocadora', lin.profile, 'Tylezia']
  for (const { path } of PAGES) {
    // Como documento y como lo pide Next al ir de una página a otra.
    for (const headers of [undefined, { RSC: '1' }]) {
      const response = await visitor.get(path, { headers })
      expect(response.status(), path).toBe(200)
      const body = await response.text()
      expect(body).toContain('Ejemplo')
      expect(
        real.filter((one) => body.includes(one)),
        path,
      ).toEqual([])
    }
  }
  for (const path of [
    '/api/tablero',
    `/api/tablero/${id}`,
    '/api/tablero/resumen?checklist=nebuloso',
    '/api/tablero/destinos?q=a',
    '/api/intercambios',
    '/api/intercambios/resumen',
    '/api/intercambios/gente',
    `/api/intercambios/gente/${lin.profile}`,
  ]) {
    const response = await visitor.get(path)
    expect(response.status(), path).toBe(401)
    const body = await response.text()
    expect(
      real.filter((one) => body.includes(one)),
      path,
    ).toEqual([])
  }
  await visitor.dispose()

  // Un anuncio concreto pide entrar, exista o no, y vuelve a él.
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`/tablero?anuncio=${id}`)
  await expect(page).toHaveURL(`/entrar?next=${encodeURIComponent(`/tablero?anuncio=${id}`)}`)
  await context.close()
  await lin.context.close()
})

for (const { path, title, sample } of PAGES) {
  test(`${path} sin cuenta: el ejemplo se toca y entrar vuelve aquí`, async ({ page }) => {
    const asked: string[] = []
    page.on('request', (request) => asked.push(new URL(request.url()).pathname))
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    // Se indexa con su dirección limpia: sin sesión cuenta qué es.
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`${path}$`),
    )
    // En la cabecera, «Comunidad» va en el color de su sección y las demás en tinta.
    const colored = await page.locator('.site-nav__item').evaluateAll((items) =>
      items
        .filter((item) => {
          const probe = item.appendChild(document.createElement('i'))
          probe.style.color = 'var(--color-section)'
          const { color } = getComputedStyle(probe)
          probe.remove()
          return getComputedStyle(item.querySelector('.np')!).color === color
        })
        .map((item) => item.getAttribute('data-section')),
    )
    expect(colored).toEqual(['comunidad'])
    const main = page.getByRole('main')
    const next = encodeURIComponent(path)
    for (const link of await main.getByRole('link', { name: 'Crear cuenta gratis' }).all())
      await expect(link).toHaveAttribute('href', new RegExp(`[?&]next=${next}$`))
    await expect(main.getByRole('link', { name: 'Entrar' }).first()).toHaveAttribute(
      'href',
      `/entrar?next=${next}`,
    )

    // Con el teclado, la segunda fila enseña lo suyo y recibe el foco.
    const example = page.getByRole('region', { name: sample })
    await expect(example.getByText('Ejemplo', { exact: true })).toBeVisible()
    const rows = example.locator('[data-post] button')
    const panes = example.locator('[data-sample]')
    await expect(panes.nth(0)).toBeVisible()
    await rows.nth(1).press('Enter')
    await expect(panes.nth(1)).toBeVisible()
    await expect(panes.nth(0)).toBeHidden()
    await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true')
    await expect(panes.nth(1).getByRole('heading').first()).toBeFocused()

    await still(page)
    const { violations } = await new AxeBuilder({ page }).include('main').analyze()
    expect(violations).toEqual([])
    // El texto de una fila se corta a dos líneas, como en el tablero; entero está en lo que abre.
    await page.addStyleTag({ content: '.tb-ad__d { display: block !important }' })
    for (const width of [390, 768, 1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      expect(formatDefects(await lintLayout(page, 'main')), `${path} a ${width}`).toBe('')
    }
    expect(asked.filter((one) => /^\/api\/(tablero|intercambios)/.test(one))).toEqual([])
  })
}

// La puerta de una página no trae lo de dentro: ni el tablero ni los intercambios de verdad.
test('sin cuenta, cada página cabe en los 155 KB y no trae el código de los miembros', async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  for (const { path } of PAGES) {
    await page.goto(path, { waitUntil: 'networkidle' })
    expect(await scriptKb(page), path).toBeLessThanOrEqual(155)
    const code = await Promise.all(
      (await scripts(page)).map(async ({ name }) => (await page.request.get(name)).text()),
    )
    expect(code.filter((one) => /\/api\/(tablero|intercambios)/.test(one)).length, path).toBe(0)
  }
  await context.close()
})
