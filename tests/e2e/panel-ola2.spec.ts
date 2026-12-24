import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import {
  docId,
  logInPanel,
  openTab,
  releaseLocks,
  restorePublished,
  WCAG,
} from './panel-helpers.ts'
import { seedAchievement } from './seed/achievements.ts'
import { seedChecklists } from './seed/checklists.ts'
import { seedDofus } from './seed/dofus-guides.ts'
import { draftGuide } from './seed/guides.ts'

const COLOR_INVALID = 'Tiene que ser un color hexadecimal de seis cifras: #2a5aaa'
const VIDEO_INVALID = 'Tiene que ser un enlace https a un vídeo de YouTube'

// El panel para Torre, ola 2 (docs/research/backlog.md, A-13 a A-22), con la segunda cuenta
// del panel de la base de pruebas.

test.describe('el panel para Torre, ola 2', () => {
  // Una sola sesión para todo el bloque, en serie: cada inicio de sesión reescribe las
  // sesiones de la cuenta.
  test.describe.configure({ mode: 'serial' })
  let page: Page
  let userId: number

  test.beforeAll(async ({ browser }) => {
    page = await (await browser.newContext()).newPage()
    userId = await logInPanel(page)
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  test.afterEach(async () => {
    await releaseLocks(page, userId)
  })

  test.afterAll(async () => {
    await page.context().close()
  })

  const publishStatus = () => page.locator('.ta-publish')
  const statusLine = () => page.locator('.ta-publish__text')

  /** Abre la vista previa en vivo; un clic antes de que el panel se monte se pierde. */
  async function openLivePreview() {
    await expect(async () => {
      if (!(await page.locator('.live-preview-toggler--active').isVisible())) {
        await page.locator('.live-preview-toggler').click()
      }
      await expect(page.locator('.live-preview-toolbar-controls')).toBeVisible({ timeout: 1500 })
    }).toPass()
  }

  test('A-16: la barra lateral dice en una línea si la página se ve', async () => {
    // Ni este logro ni la checklist de abajo los abre otra spec: Payload bloquea lo abierto.
    const live = await docId(page, 'achievement-pages', seedAchievement.previous.slug)
    await page.goto(`/admin/collections/achievement-pages/${live}`)
    await expect(statusLine()).toHaveText('En la web: visible')

    const preparing = await docId(page, 'achievement-pages', seedAchievement.next.slug)
    await page.goto(`/admin/collections/achievement-pages/${preparing}`)
    await expect(statusLine()).toHaveText('En la web: sale apagado, sin página')

    const draft = await docId(page, 'quest-guides', draftGuide.slug)
    await page.goto(`/admin/collections/quest-guides/${draft}`)
    await expect(statusLine()).toHaveText('No se ve en la web: es un borrador')
  })

  test('A-16: avisa de lo no guardado y, tras guardar el borrador, de lo no publicado', async () => {
    // Jyfus está publicada «En preparación»; la prueba la deja como estaba al acabar.
    const id = await docId(page, 'dofus-guides', seedDofus.jyfus.slug)
    try {
      await page.goto(`/admin/collections/dofus-guides/${id}`)
      await expect(statusLine()).toHaveText('En la web: el huevo sale apagado, sin página')
      await expect(publishStatus()).not.toContainText('Tienes cambios sin publicar')

      // «Otros nombres» va en la pestaña «Ficha y tarjeta» (A-22).
      await openTab(
        page
          .locator('.tabs-field__tabs')
          .getByRole('button', { name: 'Ficha y tarjeta', exact: true }),
      )
      await page.locator('#field-aliases').fill('jyfus prueba')
      await expect(publishStatus()).toContainText('Lo que acabas de cambiar aún no está guardado.')

      await page.getByRole('button', { name: 'Guardar borrador' }).click()
      // Lo que se ve sigue siendo lo publicado; el borrador solo se menciona.
      await expect(publishStatus()).toContainText(
        'Tienes cambios sin publicar: la web sigue enseñando la versión publicada.',
      )
      await expect(statusLine()).toHaveText('En la web: el huevo sale apagado, sin página')
      await expect(publishStatus()).not.toContainText('aún no está guardado')
    } finally {
      await restorePublished(page, 'dofus-guides', id)
    }
  })

  test('A-20: la vista previa tiene móvil, tableta y escritorio', async () => {
    const id = await docId(page, 'dofus-guides', seedDofus.ocre.slug)
    await page.goto(`/admin/collections/dofus-guides/${id}`)
    await openLivePreview()
    await page.locator('.live-preview-toolbar-controls .popup-button').first().click()
    // La lista sale en un portal, fuera de la barra de la vista previa.
    for (const size of ['Móvil', 'Tableta', 'Escritorio']) {
      await expect(page.getByRole('button', { name: size, exact: true })).toBeVisible()
    }
  })

  test('A-20: la vista previa de una checklist abre su página', async () => {
    const { slug } = seedChecklists.hielos
    const id = await docId(page, 'checklists', slug)
    await page.goto(`/admin/collections/checklists/${id}`)
    await openLivePreview()
    await expect(page.locator('.iframe-loader__iframe')).toHaveAttribute(
      'src',
      new RegExp(`/vista-previa\\?slug=${slug}$`),
    )
  })

  test('A-13: el panel de control dice qué hay pendiente, con atajos para crear', async () => {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { level: 1, name: 'Pendiente' })).toBeVisible()
    // La cuadrícula de colecciones de Payload ya no está: las colecciones van en el menú.
    await expect(page.locator('.dashboard__card-list')).toHaveCount(0)

    const drafts = page.getByRole('region', { name: /Borradores sin publicar/ })
    await expect(drafts.getByRole('link', { name: draftGuide.title })).toBeVisible()
    await expect(drafts.getByText('Nunca publicada').first()).toBeVisible()

    const preparing = page.getByRole('region', { name: 'En preparación' })
    await expect(
      preparing.getByRole('link', { name: seedDofus.jyfus.name, exact: true }),
    ).toBeVisible()

    const dofus = page.getByRole('region', { name: /Guías de Dofus sin checklist/ })
    await expect(dofus.getByRole('link', { name: seedDofus.jyfus.name, exact: true })).toBeVisible()

    await expect(page.getByRole('region', { name: 'Cambios recientes' })).toBeVisible()

    await page.getByRole('link', { name: 'Nueva guía de misión' }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/quest-guides\/create$/)
  })

  test('A-13: el panel de control pasa axe', async () => {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { level: 1, name: 'Pendiente' })).toBeVisible()
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  test('A-14: la guía del panel se abre desde el menú y desde «Pendiente»', async () => {
    await page.goto('/admin')
    await page.getByRole('link', { name: 'Lee la guía del panel' }).click()
    await expect(page).toHaveURL(/\/admin\/guia$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Guía del panel' })).toBeVisible()
    // Lleva la plantilla del panel: el menú sigue ahí, con su enlace a la guía.
    const navLink = page.locator('nav').getByRole('link', { name: 'Guía del panel' })
    await expect(navLink).toBeVisible()
    await expect(navLink).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('.ta-guide__cases')).toContainText(
      'lleva a la checklist de Squarespace',
    )

    await page.getByRole('link', { name: 'Versiones: tu botón de deshacer' }).click()
    await expect(page).toHaveURL(/#versiones$/)
    await expect(page.getByText('Restaurar esta versión', { exact: false })).toBeVisible()

    // La segunda cuenta de las pruebas es administradora, como la de Torre.
    await expect(page.getByText('Tu cuenta es de administrador.')).toBeVisible()
    const parts = page.locator('.ta-guide__parts')
    await expect(parts.getByRole('link', { name: 'Guías de misiones' })).toBeVisible()
  })

  test('A-14: cada lista empieza con la línea que dice qué guarda', async () => {
    await page.goto('/admin/collections/dofus-guides')
    await expect(page.getByText('Una guía por Dofus: lo que pide')).toBeVisible()
  })

  test('A-14: la guía del panel pasa axe', async () => {
    await page.goto('/admin/guia')
    await expect(page.getByRole('heading', { level: 1, name: 'Guía del panel' })).toBeVisible()
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })

  test('A-22: la guía de Dofus va en pestañas y el color se elige con un selector', async () => {
    const id = await docId(page, 'dofus-guides', seedDofus.ocre.slug)
    await page.goto(`/admin/collections/dofus-guides/${id}`)
    const tabs = page.locator('.tabs-field__tabs')
    for (const label of ['Contenido', 'Ficha y tarjeta', 'Necesitarás', 'Ajustes']) {
      await expect(tabs.getByRole('button', { name: label, exact: true })).toBeVisible()
    }
    // El Dofus y el nombre siguen fuera, siempre a la vista.
    await expect(page.locator('#field-name')).toBeVisible()

    await openTab(tabs.getByRole('button', { name: 'Ficha y tarjeta', exact: true }))
    await expect(page.locator('#field-color')).toHaveValue('#d18b23')
    const swatch = page.getByLabel('Elegir color con el selector')
    await expect(swatch).toHaveValue('#d18b23')
    await swatch.fill('#2a5aaa')
    await expect(page.locator('#field-color')).toHaveValue('#2a5aaa')

    // Un color mal escrito no se publica, y el panel dice por qué bajo el campo: al salir de
    // él, antes de guardar, y después del rechazo del servidor. Payload no valida en el
    // navegador al guardar (disableValidationOnSubmit) y, si la vuelta del form-state acaba
    // antes del clic, solo enseñaba el aviso «El siguiente campo es inválido: Ficha y tarjeta → Color».
    // Se espera a esa vuelta, como le pasa a Torre.
    const color = page.locator('.ta-color')
    const formState = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(`/admin/collections/dofus-guides/${id}`),
    )
    await page.locator('#field-color').fill('azul')
    await page.locator('#field-color').blur()
    await formState
    await expect(color.getByText(COLOR_INVALID)).toBeVisible()
    const save = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        response.url().includes(`/api/dofus-guides/${id}`),
    )
    await page.getByRole('button', { name: 'Publicar cambios', exact: true }).click()
    expect((await save).status()).toBe(400)
    await expect(
      page.getByText('El siguiente campo es inválido: Ficha y tarjeta → Color'),
    ).toBeVisible()
    await expect(color.getByText(COLOR_INVALID)).toBeVisible()
    const stored = await page.request.get(`/api/dofus-guides/${id}?depth=0&draft=true`)
    expect(((await stored.json()) as { color?: string }).color).not.toBe('azul')

    // Corregido, el mensaje se va.
    await page.locator('#field-color').fill('#2a5aaa')
    await expect(color.getByText(COLOR_INVALID)).toHaveCount(0)

    // Lo mismo con el vídeo: un enlace que no es de YouTube dice por qué bajo el campo.
    const video = page.locator('#field-video')
    const videoState = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(`/admin/collections/dofus-guides/${id}`),
    )
    await video.fill('https://vimeo.com/1')
    await video.blur()
    await videoState
    const videoField = page.locator('.field-type.text', { has: video })
    await expect(videoField.getByText(VIDEO_INVALID)).toBeVisible()
    await page.getByRole('button', { name: 'Publicar cambios', exact: true }).click()
    await expect(videoField.getByText(VIDEO_INVALID)).toBeVisible()

    await tabs.getByRole('button', { name: 'Necesitarás', exact: true }).click()
    await expect(page.getByText('Añadir Grupo')).toBeVisible()
  })

  test('A-22: la guía de misión y el logro también van en pestañas', async () => {
    const guide = await docId(page, 'quest-guides', draftGuide.slug)
    await page.goto(`/admin/collections/quest-guides/${guide}`)
    const tabs = page.locator('.tabs-field__tabs')
    await expect(tabs.getByRole('button')).toHaveText(['Contenido', 'Resumen', 'SEO'])

    const achievement = await docId(page, 'achievement-pages', seedAchievement.previous.slug)
    await page.goto(`/admin/collections/achievement-pages/${achievement}`)
    await expect(tabs.getByRole('button')).toHaveText(['Misiones', 'Texto', 'Recompensas'])
  })

  test('A-22: el selector de color pasa axe, sin excepciones', async () => {
    const id = await docId(page, 'dofus-guides', seedDofus.ocre.slug)
    await page.goto(`/admin/collections/dofus-guides/${id}`)
    await openTab(
      page
        .locator('.tabs-field__tabs')
        .getByRole('button', { name: 'Ficha y tarjeta', exact: true }),
    )
    await expect(page.getByLabel('Elegir color con el selector')).toBeVisible()
    // Solo el campo del color: el resto del formulario lo mira panel-a11y.spec.ts (A-21).
    const results = await new AxeBuilder({ page }).include('.ta-color').withTags(WCAG).analyze()
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })
})

test('A-14: la guía del panel pide iniciar sesión', async ({ page }) => {
  await page.goto('/admin/guia')
  await expect(page).toHaveURL(/\/admin\/login/)
})
