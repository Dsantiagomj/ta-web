import { expect, test, type Page } from '@playwright/test'

import { GUIDE_SEARCH_INDEX_URL, type SearchIndex } from '../../src/lib/search/guide-index.ts'
import { formatDefects, lintLayout, type LayoutDefect } from './layout-lint.ts'
import { publishedPaths, type PublishedPaths } from './published-paths.ts'
import { seedAchievement } from './seed/achievements.ts'
import { indexChecklists } from './seed/checklists-index.ts'
import { seedChecklists } from './seed/checklists.ts'
import { seedDofus } from './seed/dofus-guides.ts'
import { E2E_PANEL_USER_5, seedGuide } from './seed/guides.ts'
import { seedPages } from './seed/pages.ts'

// La revisión de la maquetación (AGENTS.md, Workflow): cada tipo de página pública a 390, 768,
// 1024, 1440 y 2560px (las páginas van a todo el ancho de la ventana), sin desbordes, sin
// textos de una palabra por línea, sin cajas que se pisen y sin texto recortado
// (layout-lint.ts). En las checklists de pasos se abre cada paso, con
// Prerrequisitos y Objetos; en el Ocre, la página de almas.
//
// En local, sobre la base sembrada, con las vistas previas del Silvestre y del Ocre. Con
// SMOKE_BASE_URL, contra un despliegue: busca lo publicado en el índice de la búsqueda y solo lee.
// Allí no entra en el panel salvo que se pida (LAYOUT_LINT_PANEL_LOGIN=1, con
// LAYOUT_LINT_PANEL_EMAIL y LAYOUT_LINT_PANEL_PASSWORD): iniciar sesión escribe la sesión de la
// cuenta, y al acabar la cierra; pide un sitio con el panel en su mismo host (dev, no
// producción). LAYOUT_LINT_PATHS añade rutas separadas por comas.

const WIDTHS = [390, 768, 1024, 1440, 2560] as const
const remote = Boolean(process.env.SMOKE_BASE_URL?.trim())

const panelAccount = remote
  ? process.env.LAYOUT_LINT_PANEL_LOGIN === '1' &&
    process.env.LAYOUT_LINT_PANEL_EMAIL &&
    process.env.LAYOUT_LINT_PANEL_PASSWORD
    ? {
        email: process.env.LAYOUT_LINT_PANEL_EMAIL,
        password: process.env.LAYOUT_LINT_PANEL_PASSWORD,
      }
    : null
  : E2E_PANEL_USER_5

test.describe.configure({ mode: 'parallel' })

test.use({ reducedMotion: 'reduce' })

/** Lo publicado en un sitio desplegado, del índice público de la búsqueda. */
async function readPublished(page: Page): Promise<PublishedPaths> {
  const response = await page.request.get(GUIDE_SEARCH_INDEX_URL)
  expect(response.ok(), GUIDE_SEARCH_INDEX_URL).toBe(true)
  return publishedPaths((await response.json()) as SearchIndex)
}

/** La primera página publicada de un tipo. */
async function firstPublished(page: Page, type: Exclude<keyof PublishedPaths, 'checklists'>) {
  const path = (await readPublished(page))[type]
  expect(path, `algo publicado: ${type}`).toBeTruthy()
  return path!
}

async function publishedChecklists(page: Page): Promise<string[]> {
  if (!remote) return [`/${seedChecklists.nebuloso.slug}`]
  const { checklists } = await readPublished(page)
  expect(checklists.length, 'alguna checklist publicada').toBeGreaterThan(0)
  return checklists
}

/** Las que solo se ven en la vista previa del panel: borradores o fichas En preparación. */
async function previewChecklists(page: Page): Promise<string[]> {
  if (!remote) {
    return [seedChecklists.silvestre.slug, indexChecklists.legacy.slug]
  }
  // Con la sesión del panel ya abierta: a una cuenta del panel la API no le corta la lista.
  const response = await page.request.get(
    '/api/checklists?where[state][not_equals]=published&limit=100&depth=0&select[slug]=true',
  )
  expect(response.ok()).toBe(true)
  const { docs, totalDocs } = (await response.json()) as {
    docs: { slug: string }[]
    totalDocs: number
  }
  expect(docs, 'todas las checklists sin publicar').toHaveLength(totalDocs)
  return docs.map(({ slug }) => slug)
}

const pages: { name: string; path: (page: Page) => Promise<string> }[] = [
  { name: 'la portada', path: async () => '/' },
  {
    name: 'una guía de misión',
    path: (page) =>
      remote ? firstPublished(page, 'guide') : Promise.resolve(`/${seedGuide.slug}`),
  },
  {
    name: 'una guía de Dofus',
    path: (page) =>
      remote ? firstPublished(page, 'dofus') : Promise.resolve(`/${seedDofus.ocre.slug}`),
  },
  {
    name: 'una página de logro',
    path: (page) =>
      remote ? firstPublished(page, 'achievement') : Promise.resolve(`/${seedAchievement.slug}`),
  },
  // Un logro sin misiones (Alineamiento): «Lo que pide el logro» en lugar de las misiones. Solo
  // en local: un sitio desplegado no lo tiene hasta que se crean sus páginas.
  ...(remote
    ? []
    : [
        {
          name: 'una página de logro sin misiones',
          path: async () => `/${seedAchievement.alignment.page.slug}`,
        },
        {
          name: 'una página de logro con vías',
          path: async () => `/${seedAchievement.paths.slug}`,
        },
      ]),
  {
    name: 'una página suelta',
    path: (page) =>
      remote ? firstPublished(page, 'page') : Promise.resolve(`/${seedPages.emote.slug}`),
  },
  { name: 'los metalogros', path: async () => '/metalogros' },
  { name: 'el índice de checklists', path: async () => '/checklists' },
  { name: 'las guías de Dofus', path: async () => '/guias-dofus' },
  { name: 'los juegos', path: async () => '/juegos' },
  { name: 'el Almanax', path: async () => '/almanax' },
  { name: 'un juego', path: async () => '/juegos/mapa' },
  { name: 'la búsqueda sin JavaScript', path: async () => '/buscar?q=es' },
  ...(process.env.LAYOUT_LINT_PATHS ?? '')
    .split(',')
    .map((path) => path.trim())
    .filter(Boolean)
    .map((path) => ({ name: path, path: async () => path })),
]

const viewport = (width: number) => ({ width, height: width < 768 ? 844 : 900 })

/** Lo que llega después de pintar (detalles, fuentes, la isla) y el fin de los fundidos. */
async function settle(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() =>
    document
      .getAnimations()
      // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((animation) => animation.playState !== 'running'),
  )
}

/** La página ya cargada, lista para revisar: la isla de la checklist suelta sus controles. */
async function ready(page: Page) {
  for (const control of ['[data-ck-more]', '[data-sl-own]']) {
    if (await page.locator(control).count()) {
      await expect(page.locator(control).first()).toBeEnabled()
    }
  }
  await settle(page)
}

async function open(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response?.status(), path).toBeLessThan(400)
  // Adonde lleva «Saltar al contenido», una sola vez en cada página.
  await expect(page.locator('main#contenido'), path).toHaveCount(1)
  await expect(page.locator('#contenido'), path).toHaveCount(1)
  await ready(page)
}

const label = (where: string, defects: LayoutDefect[]) =>
  defects.map((defect) => ({ ...defect, where: `${where}: ${defect.where}` }))

/**
 * La checklist que ya está abierta. La de pasos, entera: la página, cada paso abierto y las
 * pestañas.
 */
async function lintOpenChecklist(page: Page, path: string) {
  const found = label(path, await lintLayout(page))
  // La de almas se conoce por sus casillas.
  if (await page.locator('[data-sl-own]').count()) {
    // Por región también: otra lista al lado y sus almas por mazmorra y subzona. Es de Premium:
    // sin la vista en la página (la pública, sin Premium), sale la línea del candado.
    await page.getByRole('button', { name: 'Por región' }).click()
    if (!(await page.locator('[data-sl-view="region"]').count())) {
      await expect(page.locator('[data-sl-lock]')).toBeVisible()
      await settle(page)
      found.push(...label(`${path} por región, de Premium`, await lintLayout(page)))
      return found
    }
    await expect(page.getByRole('navigation', { name: 'Regiones', exact: true })).toBeVisible()
    await settle(page)
    found.push(...label(`${path} por región`, await lintLayout(page)))
    return found
  }
  const steps = await page
    .locator('.ck-rows [data-pick]')
    .evaluateAll((links) => links.map((link) => Number((link as HTMLElement).dataset.pick)))
  const sheet = page.locator('[data-ck-sheet]')
  for (const n of steps) {
    await page.locator(`.ck-rows [data-pick="${n}"]`).click()
    await expect(page.locator(`article#paso-${n}`)).toBeVisible()
    await settle(page)
    found.push(...label(`${path} paso ${n}`, await lintLayout(page, `article#paso-${n}`)))
    if (await sheet.evaluate((dialog: HTMLDialogElement) => dialog.open)) {
      await page.keyboard.press('Escape')
      await expect(sheet).not.toBeVisible()
    }
  }
  for (const tab of ['pre', 'obj']) {
    const link = page.locator(`[data-tab="${tab}"]`)
    if (!(await link.count())) continue
    await link.click()
    await expect(page.locator(`#ck-p-${tab}`)).toBeVisible()
    // Objetos llega del servidor al abrir su pestaña.
    await expect(page.locator(`#ck-p-${tab} [data-ck-totals]`)).toHaveCount(0)
    await settle(page)
    found.push(...label(`${path} pestaña ${tab}`, await lintLayout(page)))
  }
  return found
}

test.describe('maquetación', () => {
  for (const width of WIDTHS) {
    for (const target of pages) {
      test(`${target.name} a ${width}px`, async ({ page }) => {
        await page.setViewportSize(viewport(width))
        const path = await target.path(page)
        await open(page, path)
        const defects = await lintLayout(page)
        expect(defects, formatDefects(defects)).toEqual([])
      })
    }

    test(`las checklists publicadas a ${width}px`, async ({ page }) => {
      // Cada paso de cada checklist: varios minutos contra un despliegue.
      test.setTimeout(10 * 60_000)
      await page.setViewportSize(viewport(width))
      const defects: LayoutDefect[] = []
      for (const path of await publishedChecklists(page)) {
        await open(page, path)
        defects.push(...(await lintOpenChecklist(page, path)))
      }
      expect(defects, formatDefects(defects)).toEqual([])
    })
  }

  // Un solo test con todas las anchuras: cada inicio de sesión reescribe las sesiones de la
  // cuenta, y dos a la vez se las borrarían entre sí. La vista previa no abre el documento en
  // el panel, así que no deja bloqueos que soltar; la sesión se cierra al acabar.
  test('las checklists de la vista previa del panel', async ({ page, baseURL }) => {
    test.skip(
      !panelAccount,
      'Contra un despliegue, solo con LAYOUT_LINT_PANEL_LOGIN=1 y una cuenta del panel',
    )
    // Cada paso de cada checklist, en todos los anchos: varios minutos contra un despliegue.
    test.setTimeout(10 * 60_000)
    const login = await page.request.post('/api/users/login', { data: panelAccount })
    expect(login.ok()).toBe(true)
    try {
      const defects: LayoutDefect[] = []
      for (const slug of await previewChecklists(page)) {
        for (const width of WIDTHS) {
          await page.setViewportSize(viewport(width))
          await page.goto(`/vista-previa?slug=${slug}`)
          // En esta web y en la checklist: una ficha En preparación sin sesión lleva a
          // Squarespace, cuya dirección también lleva el slug.
          const landed = new URL(page.url())
          expect(landed.origin).toBe(new URL(baseURL!).origin)
          expect(landed.pathname).toBe(`/vista-previa/${slug}`)
          await ready(page)
          defects.push(...label(`${width}px`, await lintOpenChecklist(page, `/${slug}`)))
        }
      }
      expect(defects, formatDefects(defects)).toEqual([])
    } finally {
      await page.request.post('/api/users/logout')
    }
  })
})

// Las reglas, sobre HTML hecho a mano: cada una coge su defecto y deja en paz lo que no lo es.
test.describe('las reglas de la revisión', () => {
  const fixture = async (page: Page, body: string) => {
    await page.setViewportSize({ width: 600, height: 400 })
    await page.setContent(
      `<!doctype html><html><body style="margin:0;font:16px sans-serif">${body}</body></html>`,
    )
    return lintLayout(page)
  }
  const kinds = (defects: LayoutDefect[]) => defects.map((defect) => defect.kind)

  test('una casilla que pisa el icono de su fila es un solape', async ({ page }) => {
    const defects = await fixture(
      page,
      `<ul style="list-style:none;padding:0"><li style="display:flex;align-items:center;gap:12px">
        <input type="checkbox" style="width:24px;height:24px;margin:0 -20px 0 0">
        <span style="display:block;width:44px;height:44px;border:1px solid #888"></span>
        <span>1 × Pico de tofu</span></li></ul>`,
    )
    expect(kinds(defects), formatDefects(defects)).toEqual(['se solapan'])
  })

  test('una casilla en el hueco que le guarda su tarjeta no es un solape', async ({ page }) => {
    const defects = await fixture(
      page,
      `<ul style="list-style:none;padding:0"><li style="position:relative">
        <input type="checkbox" style="position:relative;top:21px;left:12px;width:22px;height:22px;margin:0">
        <label style="display:flex;gap:10px;margin-top:-22px;min-height:64px;padding:8px 8px 8px 44px;border:1px solid #888">
          <span style="display:block;width:48px;height:48px;background:#333"></span>
          <span>Mob Lasponja</span></label></li></ul>`,
    )
    expect(defects, formatDefects(defects)).toEqual([])
  })

  test('lo que oculta un antepasado transparente no cuenta', async ({ page }) => {
    const defects = await fixture(
      page,
      `<div style="opacity:0"><p style="width:40px;margin:0">o 30 000 kamas</p></div>`,
    )
    expect(defects, formatDefects(defects)).toEqual([])
  })

  test('una etiqueta cortada con puntos suspensivos recorta, salvo que lleve el texto entero', async ({
    page,
  }) => {
    const label =
      'overflow:hidden;white-space:nowrap;text-overflow:ellipsis;width:80px;display:block'
    const cut = await fixture(page, `<span style="${label}">Llanuras de Cania</span>`)
    expect(kinds(cut), formatDefects(cut)).toEqual(['recorta'])
    const named = await fixture(
      page,
      `<span style="${label}" title="Llanuras de Cania">Llanuras de Cania</span>`,
    )
    expect(named, formatDefects(named)).toEqual([])
  })
})
