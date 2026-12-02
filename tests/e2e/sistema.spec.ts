import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator } from '@playwright/test'

import { BLOCK_THUMBNAIL_SIZE, blockThumbnailSlugs } from '../../src/lib/admin/block-thumbnails.ts'
import { MODES, THEMES } from '../../src/lib/theme/theme.ts'
import { frame } from './frame.ts'

// El catálogo de componentes (DESIGN.md, Component catalog). En producción da 404; el
// servidor de estas pruebas lo abre con E2E_DESIGN_CATALOG=1 (playwright.config.ts).

const COMPONENTS = [
  'achievement',
  'brand',
  'site',
  'kofi',
  'buttons',
  'chips',
  'callouts',
  'figures',
  'checkbox',
  'cards',
  'torre',
  'header',
  'wells',
  'items',
  'fight',
  'table',
  'coordinates',
  'steps',
  'chain',
  'video',
  'image',
  'checklists',
  'ambience',
  'blocks',
  'theme',
  'eggs',
  'zone',
]

const sections = THEMES.flatMap((theme) => MODES.map((mode) => ({ theme, mode })))

/** El color de un valor crudo del tema (--t-*) leído en la propia sección, como rgb(). */
function rawToken(section: Locator, name: string) {
  return section.evaluate((node, token) => {
    const probe = document.createElement('span')
    probe.style.color = getComputedStyle(node).getPropertyValue(token).trim()
    node.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, name)
}

test.describe('catálogo /sistema', () => {
  test('las cifras separan los miles con un espacio fino que no se parte', async ({ page }) => {
    await page.goto('/sistema?tema=arcano&modo=dark')
    const amount = page.locator('[data-component="figures"] .amount').first()
    await expect(amount).toHaveText('1\u202F272')
    await expect(amount).toHaveCSS('white-space', 'nowrap')
  })

  test('pinta cada componente en los cinco temas y los dos modos', async ({ page }) => {
    await page.goto('/sistema')
    await expect(page.getByRole('heading', { level: 1, name: 'Sistema de diseño' })).toBeVisible()

    for (const { theme, mode } of sections) {
      const section = page.locator(`section[data-theme="${theme}"][data-mode="${mode}"]`)
      await expect(section).toHaveCount(1)
      for (const component of COMPONENTS) {
        await expect(
          section.locator(`[data-component="${component}"]`),
          `${component} en ${theme} ${mode}`,
        ).toBeVisible()
      }
    }
  })

  test('la página de logro: Necesitarás en grupos y las misiones numeradas', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/sistema?tema=arcano&modo=dark')
    const group = page.locator('[data-component="achievement"]')
    // Con los tres grupos, «Otros» incluido, con uno solo y el de un logro con vías.
    const zones = group.getByRole('region', { name: 'Necesitarás en total' })
    await expect(zones).toHaveCount(3)
    await expect(zones.first().getByRole('heading', { level: 3 })).toHaveText([
      'Objetos',
      'Combates y mazmorras',
      'Otros',
    ])
    await expect(zones.nth(1).getByRole('heading', { level: 3 })).toHaveText(['Objetos'])
    // Una lista corta en una columna y una larga en dos; una misión sin guía no es enlace.
    const lists = group.getByRole('region', { name: 'Las misiones, en orden' })
    await expect(lists).toHaveCount(3)
    const columns = (index: number) =>
      lists
        .nth(index)
        .locator('.lq__item')
        .evaluateAll(
          (rows) => new Set(rows.map((row) => Math.round(row.getBoundingClientRect().x))).size,
        )
    expect(await columns(0)).toBe(1)
    expect(await columns(1)).toBe(2)
    const plain = lists.first().locator('.lq__item:not([data-link])')
    await expect(plain).toHaveCount(1)
    await expect(plain.getByRole('link')).toHaveCount(0)
  })

  test('un logro con vías: una tarjeta por vía y «Necesitarás» de la vía marcada', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/sistema?tema=amakna&modo=dark')
    const group = page.locator('[data-component="achievement"]')
    const list = group.getByRole('region', { name: 'Las misiones, en orden' }).last()
    await expect(list.locator('.lq__fork')).toHaveText(
      'Desde la misión 4, las misiones dependen de la vía que elijas.',
    )
    const paths = list.locator('.lq__path')
    await expect(paths.getByRole('heading', { level: 3 })).toHaveText(['Traidor', 'No traidor'])
    // Las dos vías, lado a lado, siguen la numeración de las comunes.
    const tops = await paths.evaluateAll((cards) =>
      cards.map((card) => Math.round(card.getBoundingClientRect().top)),
    )
    expect(new Set(tops).size).toBe(1)
    await expect(paths.first().locator('ol')).toHaveAttribute('start', '4')
    await expect(
      paths.first().getByRole('link', { name: 'Info para un verdadero traidor' }),
    ).toBeVisible()

    const needs = group.getByRole('region', { name: 'Necesitarás en total' }).last()
    const radios = needs.getByRole('radiogroup', { name: 'Vía' }).getByRole('radio')
    await expect(radios).toHaveCount(2)
    await expect(radios.first()).toBeChecked()
    const visibleTotal = needs.locator('.lneeds__path:visible')
    await expect(visibleTotal).toHaveCount(1)
    await expect(visibleTotal).toContainText('2 × Combates (solo)')
    // Marcar la otra vía cambia el total, sin JavaScript.
    await needs.getByRole('radiogroup', { name: 'Vía' }).getByText('No traidor').click()
    await expect(radios.last()).toBeChecked()
    await expect(visibleTotal).toHaveCount(1)
    await expect(visibleTotal).toContainText('7 × Combates (solo)')
    // Y con el teclado: las flechas mueven la opción marcada.
    await radios.last().press('ArrowLeft')
    await expect(radios.first()).toBeChecked()
    await expect(visibleTotal).toContainText('2 × Combates (solo)')
  })

  test('el panel de un metalogro: logros en filas y «Otras guías» plegada, que se abre', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/sistema?tema=arcano&modo=dark')
    const group = page.locator('[data-component="cards"]')
    // Una fila con enlace y otra En preparación, sin enlace.
    await expect(group.locator('.alist a.arow')).toHaveCount(1)
    await expect(group.locator('.alist .arow--off[aria-disabled="true"]')).toHaveCount(1)
    const more = group.locator('details.zmore')
    await expect(more).toHaveCount(1)
    await expect(more).not.toHaveAttribute('open')
    const guide = more.locator('.zone__guides a').first()
    await expect(guide).toBeHidden()
    const summary = more.locator('summary')
    expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await summary.click()
    await expect(more).toHaveAttribute('open')
    await expect(guide).toBeVisible()
  })

  test('cada bloque del panel tiene su marco de 3:2, del que sale su miniatura', async ({
    page,
  }) => {
    // pnpm panel:block-thumbs captura estos marcos (src/lib/admin/block-thumbnails.ts).
    await page.goto('/sistema?tema=arcano&modo=dark')
    const group = page.locator('[data-component="blocks"]')
    const ratio = BLOCK_THUMBNAIL_SIZE.width / BLOCK_THUMBNAIL_SIZE.height
    await expect(group.locator('[data-block-thumb]')).toHaveCount(blockThumbnailSlugs.length)
    for (const slug of blockThumbnailSlugs) {
      const frame = group.locator(`[data-block-thumb="${slug}"]`)
      await expect(frame, slug).toBeVisible()
      const box = (await frame.boundingBox())!
      expect(box.width / box.height, slug).toBeCloseTo(ratio, 2)
      // Con algo dentro: un marco vacío daría una miniatura en blanco.
      expect(await frame.evaluate((node) => node.children.length), slug).toBeGreaterThan(0)
    }
  })

  test('el CSS escrito a mano lee los colores del tema de su sección', async ({ page }) => {
    await page.goto('/sistema')

    for (const { theme, mode } of sections) {
      const section = page.locator(`#${theme}-${mode}`)
      const card = section.locator('.torre__box').first()
      const chip = section.locator('.coord').first()
      expect(await card.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
        await rawToken(section, '--t-surface'),
      )
      expect(await chip.evaluate((node) => getComputedStyle(node).color)).toBe(
        await rawToken(section, '--t-accent'),
      )
    }
  })

  test('un chip de coordenadas copia /travel x,y y lo anuncia', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/sistema?tema=arcano&modo=dark')

    const chip = page.getByRole('button', { name: '[1,-17], copiar /travel 1,-17' })
    await chip.click()

    await expect(page.getByRole('status')).toHaveText('Copiado: /travel 1,-17')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/travel 1,-17')

    await page.getByRole('button', { name: '[5,-18], copiar /travel 5,-18' }).press('Enter')
    await expect(page.getByRole('status')).toHaveText('Copiado: /travel 5,-18')
  })

  test('un objeto copia su nombre, lo anuncia y su icono también copia', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/sistema?tema=arcano&modo=dark')

    // En reposo, el objeto se ve como siempre: sin el icono de copiar.
    const header = page.locator('[data-component="header"]')
    const name = header.getByRole('button', { name: 'Copiar Ojo de arakmutada' })
    await expect(name.locator('.copyname__i').first()).toHaveCSS('opacity', '0')

    // Un clic en el hueco del icono copia el nombre, sin la cantidad.
    const row = header.locator('li', {
      has: page.getByRole('button', { name: 'Copiar Ojo de arakmutada' }),
    })
    // El centro del hueco de 44px: el ::after del nombre lo cubre.
    await row.click({ position: { x: 22, y: 22 } })
    await expect(page.getByRole('status')).toHaveText('Copiado: Ojo de arakmutada')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Ojo de arakmutada')
    await expect(name).toHaveAttribute('data-copied', '')

    // Con el ratón encima: el nombre en accent y el icono a la vista.
    await name.hover()
    await expect(name.locator('.copyname__ok')).toHaveCSS('opacity', '1')

    // En el chip, «× 1» va justo detrás del nombre: el chip no enseña icono de copiar.
    const chip = page.getByRole('button', { name: 'Copiar Dofus Esmeralda' })
    await chip.hover()
    await expect(chip.locator('.copyname__i').first()).toBeHidden()

    await page.getByRole('button', { name: 'Copiar Pico de tofu' }).press('Enter')
    await expect(page.getByRole('status')).toHaveText('Copiado: Pico de tofu')
  })

  test('todo control con hit-target tiene al menos 40px de objetivo', async ({ page }) => {
    await page.goto('/sistema?tema=arcano&modo=dark')
    const heights = await page
      .locator('.hit-target')
      .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el, '::after').height)))
    expect(heights.length).toBeGreaterThan(0)
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(40)
  })

  test('el objetivo de un chip de coordenadas mide al menos 40px de alto', async ({ page }) => {
    await page.goto('/sistema?tema=arcano&modo=dark')
    // El chip dibujado mide 32px; el ::after transparente agranda el área que se pulsa.
    const height = await page
      .locator('.coord')
      .first()
      .evaluate((chip) => {
        const after = getComputedStyle(chip, '::after')
        return (
          chip.getBoundingClientRect().height - parseFloat(after.top) - parseFloat(after.bottom)
        )
      })
    expect(height).toBeGreaterThanOrEqual(40)
  })

  test('los huecos de los iconos son claros en modo claro', async ({ page }) => {
    await page.goto('/sistema')
    for (const theme of THEMES) {
      const section = page.locator(`#${theme}-light`)
      const well = section.locator('[data-component="wells"] .well').first()
      // Lo que pinta el hueco es su rombo (::before, opción D de Torre); la caja no pinta nada.
      const fill = (node: Element) => getComputedStyle(node, '::before').backgroundColor
      expect(await well.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
        'rgba(0, 0, 0, 0)',
      )
      expect(await well.evaluate(fill)).not.toBe(await rawToken(section, '--t-bg'))
      // El color del rombo en 0-255, sea rgb() o color(srgb …), que da color-mix.
      const [r, g, b, a] = await well.evaluate((node) => {
        const canvas = document.createElement('canvas').getContext('2d')!
        canvas.fillStyle = getComputedStyle(node, '::before').backgroundColor
        canvas.fillRect(0, 0, 1, 1)
        return [...canvas.getImageData(0, 0, 1, 1).data]
      })
      // Opaco: un relleno transparente daría 0 y no diría nada.
      expect(a).toBe(255)
      // Claro, como el chip de coordenadas (DESIGN.md, Icon wells).
      expect((r! + g! + b!) / 3).toBeGreaterThan(180)
    }
  })

  test('el vídeo no carga nada de YouTube hasta pulsar', async ({ page }) => {
    const youtube: string[] = []
    page.on('request', (request) => {
      if (/youtube|ytimg|googlevideo/.test(new URL(request.url()).hostname)) {
        youtube.push(request.url())
      }
    })
    await page.goto('/sistema?tema=arcano&modo=dark')
    const video = page.locator('[data-component="video"]')
    await expect(video.locator('iframe')).toHaveCount(0)
    expect(youtube).toEqual([])

    await video
      .getByRole('link', { name: /^Ver el vídeo/ })
      .first()
      .click()

    await expect(video.locator('iframe').first()).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/VaY3tyYTq4A?autoplay=1',
    )
  })

  test('una captura se abre a pantalla completa y Esc la cierra', async ({ page }) => {
    await page.goto('/sistema?tema=arcano&modo=dark')
    const link = page
      .locator('[data-component="image"]')
      .getByRole('link', { name: /^Ver imagen a pantalla completa/ })
    await link.click()

    const viewer = page.getByRole('dialog', { name: 'Imagen a pantalla completa' })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('img')).toBeVisible()
    // El visor abre el original, otra petición: se espera a que llegue, y decode() falla si
    // no carga.
    await viewer.locator('img').evaluate((img: HTMLImageElement) => img.decode())
    expect(
      await viewer.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth),
    ).toBeGreaterThan(0)
    await expect(viewer.getByText('Hupe Esse, en la Biblioteca de Astrub.')).toBeVisible()
    // El visor toma el tema y el modo de la sección de la captura.
    await expect(viewer).toHaveAttribute('data-theme', 'arcano')

    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(link).toBeFocused()
  })

  test('el visor se cierra con el botón Cerrar y con un clic fuera de la imagen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/sistema?tema=bonta&modo=light')
    const link = page
      .locator('[data-component="image"]')
      .getByRole('link', { name: /^Ver imagen a pantalla completa/ })
    const viewer = page.getByRole('dialog', { name: 'Imagen a pantalla completa' })

    await link.click()
    await expect(viewer).toBeVisible()
    await expect(viewer).toHaveAttribute('data-theme', 'bonta')
    // La imagen nunca pasa del ancho de la pantalla.
    const box = (await viewer.locator('img').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)

    await viewer.getByRole('button', { name: 'Cerrar' }).click()
    await expect(viewer).toBeHidden()
    await expect(link).toBeFocused()

    await link.click()
    await expect(viewer).toBeVisible()
    // Un clic en el fondo, lejos de la imagen y del pie.
    await page.mouse.click(195, 830)
    await expect(viewer).toBeHidden()
    await expect(link).toBeFocused()
  })

  test('el visor abierto pasa axe (WCAG 2.2 AA)', async ({ page }) => {
    await page.goto('/sistema?tema=arcano&modo=light')
    await page
      .locator('[data-component="image"]')
      .getByRole('link', { name: /^Ver imagen a pantalla completa/ })
      .click()
    await expect(page.getByRole('dialog', { name: 'Imagen a pantalla completa' })).toBeVisible()
    await page.waitForFunction(() =>
      document
        .getAnimations()
        // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .every((animation) => animation.playState === 'finished'),
    )

    const results = await new AxeBuilder({ page })
      .include('dialog')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()

    expect(
      results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
    ).toEqual([])
  })

  // Una prueba por tema y modo (?tema= y ?modo= dejan una sola sección): el catálogo entero
  // en una sola pasada de axe rozaba el tiempo de una prueba con la máquina cargada.
  for (const { theme, mode } of sections) {
    test(`pasa axe (WCAG 2.2 AA) en ${theme} ${mode}`, async ({ page }) => {
      await page.goto(`/sistema?tema=${theme}&modo=${mode}`)
      // El contraste se mide en reposo: durante la entrada escalonada de la cabecera
      // (opacity de 0 a 1, DESIGN.md, Motion) el texto aún no tiene su color final.
      await page.waitForFunction(() =>
        document
          .getAnimations()
          // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .every((animation) => animation.playState === 'finished'),
      )

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()

      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
})

test.describe('catálogo /sistema con el aspecto de la opción D', () => {
  test('los títulos van en Rowdies y Lexend, y las secciones a la izquierda', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/sistema?tema=amakna&modo=dark')
    const family = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replaceAll('"', ''))
    expect(await family('h1')).toBe('Rowdies')
    expect(await family('section h2')).toBe('Lexend')
    expect(await family('[data-component] h3')).toBe('Lexend')
    const h1 = (await page.locator('h1').boundingBox())!
    expect(h1.x).toBeCloseTo(frame(1440).left, 0)
  })

  test('el huevo de la checklist se apaga hasta terminarla', async ({ page }) => {
    await page.goto('/sistema?tema=amakna&modo=dark')
    const egg = (state: string) =>
      page
        .locator(`[data-component="eggs"] [data-ck-state="${state}"] .ck-egg img`)
        .evaluate((img) => getComputedStyle(img).filter)
    expect(await egg('todo')).toMatch(/grayscale/)
    expect(await egg('done')).not.toMatch(/grayscale/)
  })

  test('a 390px no se sale de la pantalla', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/sistema?tema=amakna&modo=dark')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
})

// DESIGN.md, Imagery: srcset y sizes eligen el ancho que necesita la pantalla; el visor
// abre el original subido. Las capturas del catálogo son archivos estáticos sin original:
// abre el más ancho, el WebP del enlace.
test.describe('catálogo /sistema en un móvil', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })

  test('la captura carga su ancho de 480 y el visor abre el archivo del enlace', async ({
    page,
  }) => {
    await page.goto('/sistema?tema=arcano&modo=dark')
    const figure = page.locator('[data-component="image"]')
    const image = figure.locator('figure img')
    await image.scrollIntoViewIfNeeded()
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toMatch(/\/seis-pies-hupe-esse-480\.avif$/)

    await figure.getByRole('link', { name: /^Ver imagen a pantalla completa/ }).click()
    const viewer = page.getByRole('dialog', { name: 'Imagen a pantalla completa' })
    await expect
      .poll(() => viewer.locator('img').evaluate((img: HTMLImageElement) => img.currentSrc))
      .toMatch(/\/seis-pies-hupe-esse\.webp$/)
  })
})
