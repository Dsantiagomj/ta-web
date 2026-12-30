import { expect, test, type Locator, type Page } from '@playwright/test'

import { seedGuide } from './seed/guides.ts'

// El movimiento del sitio (DESIGN.md, Motion): entre páginas, una transición de vista con la
// cabecera quieta; dentro de la página, lo que se abre y se cierra lo hace con una transición
// de opacidad y transform, en los dos sentidos. Con movimiento reducido, nada se mueve.

const guide = `/${seedGuide.slug}`

type Reveal = { path: string; transition: boolean; types: string[]; header: string }

/** Anota cada página que se muestra: su ruta, si llegó con transición de vista, sus tipos y el nombre de la cabecera. */
async function recordReveals(page: Page) {
  await page.addInitScript(() => {
    // sessionStorage sobrevive a la navegación de la pestaña; si el navegador lo bloquea,
    // la prueba no puede saber qué pasó y lo dice.
    const store = (reveal: Reveal) => {
      try {
        const list = JSON.parse(sessionStorage.getItem('reveals') ?? '[]') as Reveal[]
        sessionStorage.setItem('reveals', JSON.stringify([...list, reveal]))
      } catch {
        document.documentElement.dataset.revealsBroken = 'sin sessionStorage'
      }
    }
    addEventListener('pagereveal', (event) => {
      const transition = (event as Event & { viewTransition: ViewTransition | null }).viewTransition
      const header = document.querySelector('[data-site-header]')
      store({
        path: location.pathname,
        transition: Boolean(transition),
        types: transition ? [...(transition.types ?? [])] : [],
        header: header ? getComputedStyle(header).viewTransitionName : '',
      })
    })
  })
}

const reveals = (page: Page) =>
  page.evaluate(() => {
    // Si alguna página no pudo guardar lo que vio, la lista estaría incompleta: falla aquí.
    if (document.documentElement.dataset.revealsBroken) {
      throw new Error('Sin sessionStorage: una página no pudo anotar si llegó con transición')
    }
    try {
      return JSON.parse(sessionStorage.getItem('reveals') ?? '[]') as Reveal[]
    } catch {
      throw new Error('Sin sessionStorage: no se pueden leer las páginas mostradas')
    }
  })

/**
 * Lo que vio la página `path` al mostrarse. La URL y el h1 de la página nueva están antes de
 * su primer pintado, que es cuando llega `pagereveal`: en un CI cargado, leer la lista en
 * cuanto se ve el h1 daba solo la página anterior. Se espera a que la nueva se muestre.
 */
async function revealOf(page: Page, path: string) {
  await expect.poll(async () => (await reveals(page)).map((reveal) => reveal.path)).toContain(path)
  return (await reveals(page)).filter((reveal) => reveal.path === path).at(-1)!
}

/**
 * Cierra un diálogo abierto y mira cómo queda en el primer fotograma de su salida: sigue
 * pintado (la transición de display lo mantiene), pero ya no recibe clics.
 */
const whileLeaving = (dialog: Locator) =>
  dialog.evaluate((node) => {
    const open = getComputedStyle(node).pointerEvents
    ;(node as HTMLDialogElement).close()
    const style = getComputedStyle(node)
    return { open, display: style.display, leaving: style.pointerEvents }
  })

/** Las transiciones CSS que arrancan dentro de un elemento: «clase:propiedad». */
async function watchTransitions(target: Locator) {
  await target.evaluate((node) => {
    const seen: string[] = []
    ;(node as HTMLElement & { seen?: string[] }).seen = seen
    node.addEventListener('transitionrun', (event) => {
      const el = event.target as Element
      const { propertyName } = event as TransitionEvent
      seen.push(`${el.classList[0] ?? el.tagName.toLowerCase()}:${propertyName}`)
    })
  })
}

const transitions = (target: Locator) =>
  target.evaluate((node) => (node as HTMLElement & { seen?: string[] }).seen ?? [])

/** Espera a que acaben las transiciones CSS en curso, como haría quien mira la pantalla. */
const settle = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )

/**
 * La página `path` tarda en pintarse por primera vez, como en un CI cargado (2026-11-15): su
 * DOM ya está, la URL cambió y el h1 se ve, pero su `pagereveal` aún no ha llegado. Una hoja
 * de estilo lenta con `blocking="render"` retiene ese primer pintado sin frenar el parser.
 */
async function holdFirstRender(page: Page, path: string) {
  await page.route('**/__primer-pintado-lento.css', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    await route.fulfill({ contentType: 'text/css', body: '' })
  })
  await page.addInitScript((path) => {
    if (location.pathname !== path) return
    const link = Object.assign(document.createElement('link'), {
      rel: 'stylesheet',
      href: '/__primer-pintado-lento.css',
    })
    link.setAttribute('blocking', 'render')
    // Solo bloquea el pintado dentro del <head>, que el parser aún no ha creado.
    const observer = new MutationObserver(() => {
      if (!document.head) return
      observer.disconnect()
      document.head.append(link)
    })
    observer.observe(document, { childList: true, subtree: true })
  }, path)
}

async function ready(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

test.describe('entre páginas', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })

  test('un enlace abre la página siguiente con una transición de vista y la cabecera quieta', async ({
    page,
  }) => {
    await recordReveals(page)
    await holdFirstRender(page, '/metalogros')
    await ready(page, guide)
    await page.getByRole('button', { name: 'Misiones', exact: true }).click()
    await page
      .locator('#menu-misiones')
      .getByRole('link', { name: 'Ver todas las misiones' })
      .click()
    await expect(page).toHaveURL(/\/metalogros$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const metalogros = await revealOf(page, '/metalogros')
    expect(metalogros.transition).toBe(true)
    expect(metalogros.types).toContain('pagina')
    expect(metalogros.header).toBe('site-hdr')
  })

  test('el logo también navega con transición, sin la navegación del cliente de Next', async ({
    page,
  }) => {
    await recordReveals(page)
    await ready(page, guide)
    await page.getByRole('banner').getByRole('link', { name: 'Torrente Arcano' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const home = await revealOf(page, '/')
    // Dos páginas cargadas de verdad: la guía y la portada, que llega con transición.
    expect((await reveals(page)).map((reveal) => reveal.path)).toEqual([guide, '/'])
    expect(home.transition).toBe(true)
  })

  test('fuera de la transición, la cabecera no lleva nombre: el cambio de modo la revela con la página', async ({
    page,
  }) => {
    await ready(page, guide)
    const name = await page
      .locator('[data-site-header]')
      .evaluate((node) => getComputedStyle(node).viewTransitionName)
    expect(name).toBe('none')
  })
})

test.describe('entre páginas con movimiento reducido', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

  test('la página siguiente llega sin transición', async ({ page }) => {
    await recordReveals(page)
    await ready(page, guide)
    await page.getByRole('banner').getByRole('link', { name: 'Torrente Arcano' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect((await revealOf(page, '/')).transition).toBe(false)
  })
})

test.describe('cabecera', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })

  test('una escena entra y sale con opacidad, y su fondo cambia de alto con ella', async ({
    page,
  }) => {
    await ready(page, guide)
    const nav = page.getByRole('navigation', { name: 'Principal' })
    const bar = page.locator('[data-site-header]')
    await watchTransitions(bar)
    const dofus = nav.getByRole('button', { name: 'Dofus', exact: true })
    await dofus.click()
    await expect(page.locator('#menu-dofus')).toBeVisible()
    await settle(page)
    // Abrir Misiones cierra Dofus: los dos se mueven a la vez.
    await nav.getByRole('button', { name: 'Misiones', exact: true }).click()
    await expect(page.locator('#menu-dofus')).toBeHidden()
    await settle(page)
    await page.keyboard.press('Escape')
    await expect(page.locator('#menu-misiones')).toBeHidden()

    const seen = await transitions(bar)
    expect(seen.filter((t) => t === 'panel:opacity').length).toBeGreaterThanOrEqual(4)
    expect(seen).toContain('scenes:height')
    expect(seen).toContain('panel:display')
  })

  test('los botones y enlaces cambian de color con transición', async ({ page }) => {
    await ready(page, guide)
    const button = page.getByRole('button', { name: 'Dofus', exact: true })
    const link = page.getByRole('contentinfo').getByRole('link').first()
    for (const target of [button, link]) {
      const property = await target.evaluate((node) => getComputedStyle(node).transitionProperty)
      expect(property).toMatch(/color/)
    }
  })

  test('la búsqueda se abre y se cierra con transición, y sus resultados aparecen suaves', async ({
    page,
  }) => {
    await ready(page, guide)
    const dialog = page.locator('dialog.sdlg')
    await watchTransitions(dialog)
    await page.keyboard.press('Control+k')
    await expect(dialog).toBeVisible()
    await page.keyboard.type(seedGuide.title.slice(0, 6))
    await expect(dialog.locator('.sdlg__list a').first()).toBeVisible()
    await settle(page)
    // Desde un resultado: en el campo, Esc primero lo vacía.
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    const seen = await transitions(dialog)
    expect(seen).toContain('dlg:opacity')
    expect(seen).toContain('dlg:overlay')
    expect(seen.some((t) => t.endsWith(':opacity') && !t.startsWith('dlg:'))).toBe(true)
  })

  test('mientras la búsqueda sale, no recibe clics', async ({ page }) => {
    await ready(page, guide)
    const dialog = page.locator('dialog.sdlg')
    await page.keyboard.press('Control+k')
    await expect(dialog).toBeVisible()
    await settle(page)
    const state = await whileLeaving(dialog)
    expect(state.open).toBe('auto')
    expect(state.display).not.toBe('none')
    expect(state.leaving).toBe('none')
  })
})

test.describe('menú del móvil', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' })

  test('el menú baja y sube, y cada sección se abre con transición', async ({ page }) => {
    await ready(page, guide)
    const sheet = page.locator('#site-sheet')
    await watchTransitions(sheet)
    await page.getByRole('button', { name: 'Menú' }).click()
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: /^Dofus/ }).click()
    await expect(sheet.getByRole('link', { name: 'Dofus Ocre' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()

    const seen = await transitions(sheet)
    expect(seen).toContain('sheet:transform')
    expect(seen).toContain('sheet:overlay')
  })

  test('mientras el menú sube, no recibe clics', async ({ page }) => {
    await ready(page, guide)
    const sheet = page.locator('#site-sheet')
    await page.getByRole('button', { name: 'Menú' }).click()
    await expect(sheet).toBeVisible()
    await settle(page)
    const state = await whileLeaving(sheet)
    expect(state.open).toBe('auto')
    expect(state.display).not.toBe('none')
    expect(state.leaving).toBe('none')
  })
})

test.describe('guía', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })

  test('la imagen a pantalla completa se cierra con transición', async ({ page }) => {
    await page.goto(guide)
    await page
      .getByRole('link', { name: /^Ver imagen a pantalla completa/ })
      .first()
      .click()
    const viewer = page.locator('dialog.viewer')
    await expect(viewer).toBeVisible()
    await settle(page)
    await watchTransitions(viewer)
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    const seen = await transitions(viewer)
    expect(seen).toContain('viewer:overlay')
    expect(seen).toContain('viewer__caption:opacity')
  })

  test('la imagen crece desde su sitio, vuelve a él y al reabrirla sale otra vez de allí', async ({
    page,
  }) => {
    await page.goto(guide)
    const link = page.getByRole('link', { name: /^Ver imagen a pantalla completa/ }).first()
    const viewer = page.locator('dialog.viewer')
    // Lo que se ve de la imagen (su caja, menos el recorte) en el primer y el último fotograma.
    const travel = () =>
      viewer.locator('img').evaluate((image) => {
        const [motion] = image.getAnimations()
        if (!motion) return null
        const box = () => Math.round(image.getBoundingClientRect().width)
        motion.pause()
        motion.currentTime = 0
        const from = box()
        motion.finish()
        return { from, to: box() }
      })
    for (let time = 0; time < 2; time++) {
      await link.click()
      await expect(viewer).toBeVisible()
      const opening = (await travel())!
      expect(opening.from).toBeLessThan(opening.to)
      await page.keyboard.press('Escape')
      const closing = (await travel())!
      expect(closing).toEqual({ from: opening.to, to: opening.from })
      await expect(viewer).toBeHidden()
    }
  })

  test('el reproductor del vídeo aparece con un fundido', async ({ page }) => {
    await page.goto(guide)
    const frame = page.locator('.video__frame').first()
    await watchTransitions(frame)
    await page.getByRole('link', { name: `Ver el vídeo: ${seedGuide.video.title}` }).click()
    await expect(frame.locator('iframe')).toHaveCount(1)
    // El enlace (portada o insignia) sigue debajo, inerte: el reproductor se funde sobre él,
    // no sobre el vacío.
    await expect(frame.locator('.video__badge')).toBeVisible()
    await expect(frame.locator('.video__link')).toHaveJSProperty('inert', true)
    await expect.poll(() => transitions(frame)).toContain('video__player:opacity')
  })
})

test.describe('portada', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })

  // Sale de debajo de la carta: se desliza y el recorte lo tapa hasta el borde de ella.
  test('el panel de resultados de la búsqueda entra y sale con transición', async ({ page }) => {
    await page.goto('/')
    const field = page.getByRole('combobox', { name: '¿Qué misión estás haciendo?' })
    const panel = page.locator('.cbx')
    await watchTransitions(panel)
    await field.fill('es')
    await expect(panel).toBeVisible()
    await settle(page)
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    const seen = await transitions(panel)
    expect(seen.filter((t) => t === 'cbx:translate').length).toBeGreaterThanOrEqual(2)
    expect(seen).toContain('cbx:display')
  })
})

test.describe('índice de metalogros', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })

  async function spyTransitions(page: Page) {
    await page.addInitScript(() => {
      const w = window as unknown as { vt: string[][] }
      w.vt = []
      const start = document.startViewTransition?.bind(document)
      if (!start) return
      document.startViewTransition = ((
        arg: ViewTransitionUpdateCallback | { types?: string[] },
      ) => {
        w.vt.push(typeof arg === 'function' ? [] : [...(arg.types ?? [])])
        return start(arg as never)
      }) as typeof document.startViewTransition
    })
  }

  test('entrar en una zona, filtrar y volver: cada cambio con su transición', async ({ page }) => {
    await spyTransitions(page)
    await page.goto('/metalogros')
    await page.locator('.wm-row[data-zone="astrub"]').click()
    await expect(page.locator('.wm')).toHaveAttribute('data-open', 'astrub')
    await page.getByRole('button', { name: 'Todas las zonas' }).click()
    await expect(page.locator('.wm')).not.toHaveAttribute('data-open')
    await page.goBack()
    await expect(page.locator('.wm')).toHaveAttribute('data-open', 'astrub')
    await page.goBack()
    await expect(page.locator('.wm')).not.toHaveAttribute('data-open')
    await page.locator('.wm__find .wm-level label').nth(1).click()
    const calls = () => page.evaluate(() => (window as unknown as { vt: string[][] }).vt)
    await expect
      .poll(calls)
      .toEqual([['zona-entra'], ['zona-vuelve'], ['zona-entra'], ['zona-vuelve'], ['zona-filtra']])
  })

  test('el mapa vuela a la zona y vuelve, sin saltos', async ({ page }) => {
    await page.goto('/metalogros')
    // El código del mapa llega con el primer gesto; con él, los contornos de las zonas.
    // Un gesto antes de que la página escuche no cuenta: se repite hasta que llegan.
    let step = 0
    await expect(async () => {
      step += 1
      await page.mouse.move(20 + step, 20)
      await expect(page.locator('.wm-land').first()).toBeAttached({ timeout: 500 })
    }).toPass()
    /** Cuánto se acerca el mapa en cada fotograma, hasta que se para. */
    const watch = () =>
      page.evaluate(
        () =>
          new Promise<number[]>((resolve) => {
            const world = document.querySelector<HTMLElement>('.wm__world')!
            const seen: number[] = []
            let still = 0
            const frame = () => {
              const { a } = new DOMMatrix(getComputedStyle(world).transform)
              still = a === seen.at(-1) ? still + 1 : 0
              seen.push(a)
              if (seen.length > 20 && still > 10) resolve(seen)
              else requestAnimationFrame(frame)
            }
            requestAnimationFrame(frame)
          }),
      )
    const flies = async (click: () => Promise<void>) => {
      const [scales] = await Promise.all([watch(), click()])
      return { from: scales[0]!, to: scales.at(-1)!, stops: new Set(scales).size }
    }
    const enter = await flies(() => page.locator('.wm-row[data-zone="astrub"]').click())
    expect(enter.to).toBeGreaterThan(enter.from * 1.5)
    expect(enter.stops).toBeGreaterThan(8)
    const back = await flies(() => page.getByRole('button', { name: 'Todas las zonas' }).click())
    expect(back.to).toBeCloseTo(enter.from, 2)
    expect(back.stops).toBeGreaterThan(8)
  })
})

test.describe('índice de metalogros con movimiento reducido', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

  test('la zona se abre sin transición de vista', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { vt: number }
      w.vt = 0
      const start = document.startViewTransition?.bind(document)
      if (!start) return
      document.startViewTransition = ((arg: never) => {
        w.vt += 1
        return start(arg)
      }) as typeof document.startViewTransition
    })
    await page.goto('/metalogros')
    await page.locator('.wm-row[data-zone="astrub"]').click()
    await expect(page.locator('.wm')).toHaveAttribute('data-open', 'astrub')
    expect(await page.evaluate(() => (window as unknown as { vt: number }).vt)).toBe(0)
  })
})
