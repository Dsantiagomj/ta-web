import { expect, test, type Page } from '@playwright/test'

import { premiumWithTeam } from './fixtures/cuentas-equipo'
import { memberCookies, ORIGIN } from './fixtures/cuentas-api'
import { touchProblems } from './fixtures/toques'
import { indexChecklists } from './seed/checklists-index.ts'
import { seedChecklists } from './seed/checklists.ts'
import { E2E_PANEL_USER_14, seedGuide } from './seed/guides.ts'

// SA-29: en un móvil de 390px, todo lo que se pulsa mide al menos 44px y ninguna página se sale
// por un lado (DESIGN.md, Accessibility). También con sesión y con los menús abiertos.

const checklist = `/${seedChecklists.nebuloso.slug}`

type Stop = [path: string, open?: (page: Page) => Promise<void>, name?: string]

const press =
  (name: string | RegExp, role: 'button' | 'tab' | 'link' = 'button') =>
  async (page: Page) => {
    await page.getByRole(role, { name }).first().click()
  }

const PUBLIC: Stop[] = [
  ['/'],
  [`/${seedGuide.slug}`],
  ['/la-ocasion-hace-al-ladron'],
  ['/metalogros'],
  ['/guias-dofus'],
  ['/checklists'],
  ['/dofus-ocre'],
  [checklist],
  [checklist, press('Más opciones'), 'más opciones'],
  ['/novedades'],
  ['/planificador'],
  ['/tablero'],
  ['/intercambios'],
  ['/buscar?q=paso'],
  ['/entrar'],
  ['/premium'],
  ['/no-existe'],
  ['/', press('Menú'), 'menú'],
  ['/', press(/^Buscar/), 'búsqueda'],
  ['/', press(/Apariencia/), 'apariencia'],
]

const MEMBER: Stop[] = [
  [`/${seedGuide.slug}`],
  [`/${seedGuide.slug}`, press('Añadir nota'), 'nota'],
  [`/${seedGuide.slug}`, press(/^Juegas con /), 'con quién juegas'],
  ['/la-ocasion-hace-al-ladron'],
  ['/la-ocasion-hace-al-ladron', press(/^Juegas con /), 'con quién juegas'],
  ['/', press(/Tu cuenta|Lin/), 'menú de la cuenta'],
  [checklist],
  [checklist, press(/grupo/i), 'grupo'],
  ['/planificador'],
  ['/tablero'],
  ['/intercambios'],
  ['/cuenta'],
  ['/cuenta/perfil'],
  ['/cuenta/personaje'],
  ['/cuenta/personaje', press('Editar personaje'), 'editar personaje'],
  ['/cuenta/suscripcion'],
  ['/cuenta/privacidad'],
]

/** Recorre las paradas a la vez, de cuatro en cuatro, y dice qué falla en cada una. */
async function visit(newPage: () => Promise<Page>, stops: Stop[]) {
  const found: Record<string, string[]> = {}
  const queue = [...stops]
  const worker = async () => {
    for (let stop = queue.shift(); stop; stop = queue.shift()) {
      const [path, open, name] = stop
      const page = await newPage()
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await open?.(page)
      await page.waitForTimeout(500)
      // Una ruta sin sembrar redirige a la web pública: aquí solo se mide esta.
      expect(page.url()).toContain(ORIGIN)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), path).toBe(true)
      const problems = await touchProblems(page)
      if (problems.length) found[name ? `${path} (${name})` : path] = problems
      await page.close()
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  return found
}

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

test('sin sesión, todo se pulsa con el dedo y nada se sale', async ({ browser }) => {
  test.setTimeout(120_000)
  const context = await browser.newContext({ ...PHONE, baseURL: ORIGIN })
  expect(await visit(() => context.newPage(), PUBLIC)).toEqual({})
  await context.close()
})

// Con el dedo, «Más opciones» pasa de 40 a 44px: el buscador le deja sitio en su fila.
test('en la checklist, «Más opciones» sigue al lado del buscador', async ({ browser }) => {
  const context = await browser.newContext({ ...PHONE, baseURL: ORIGIN })
  const page = await context.newPage()
  await page.goto(checklist)
  const middle = async (role: 'searchbox' | 'button', name: string | RegExp) => {
    const box = await page.getByRole(role, { name }).first().boundingBox()
    return box!.y + box!.height / 2
  }
  await expect(page.getByRole('searchbox').first()).toHaveAttribute('placeholder', 'Buscar paso')
  expect(await middle('button', 'Más opciones')).toBeCloseTo(await middle('searchbox', /paso/), 0)
  await context.close()
})

test('con sesión Premium, también', async ({ playwright, browser }) => {
  test.setTimeout(120_000)
  const member = await premiumWithTeam(playwright, browser)
  await member.context.close()
  const context = await browser.newContext({ ...PHONE, baseURL: ORIGIN })
  await context.addCookies(memberCookies(member.cookie))
  expect(await visit(() => context.newPage(), MEMBER)).toEqual({})
  await context.close()
})

// Las almas solo se ven en la vista previa del panel (seed/checklists-index.ts).
test('la lista de almas, también', async ({ browser }) => {
  test.setTimeout(120_000)
  const context = await browser.newContext({ ...PHONE, baseURL: ORIGIN })
  const login = await context.request.post('/api/users/login', { data: E2E_PANEL_USER_14 })
  expect(login.ok()).toBe(true)
  const page = await context.newPage()
  await page.goto(`/vista-previa?slug=${indexChecklists.legacy.slug}`)
  await expect(page.locator('[data-sl-own]').first()).toBeEnabled()
  expect(await touchProblems(page)).toEqual([])
  await context.close()
})
