import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { formatDefects, lintLayout } from './layout-lint'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// Los nombres más largos que admite una cuenta (UX-19 de la auditoría de UI, audits/ui-audit-backlog.md en ta-web-private):
// cuarenta caracteres, de una sola palabra o de varias. Ninguna vista de miembro puede
// ensanchar la página, partir el nombre letra a letra ni taparlo con sus botones.

/** PROFILE_NAME_MAX de src/lib/members/profiles.ts (importarlo arrastra el módulo de la app). */
const PROFILE_NAME_MAX = 40

/** Una sola palabra: no tiene dónde partirse. */
const ONE_WORD = 'Rhea-Xx-La-Destructora-Del-Mundo-Doce-12'
/** Varias palabras: en una columna estrecha sale una por línea. */
const MANY_WORDS = 'La Señora de los Cuarenta Caracteres Oro'

/** Cuarenta letras anchas: la palabra más ancha que cabe en el límite. */
const WIDE = 'W'.repeat(40)

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1024, height: 800 }

/** Espera a que acaben las animaciones de entrada, como maquetacion.spec.ts. */
async function settle(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((animation) => animation.playState !== 'running'),
  )
}

async function expectCleanLayout(page: Page, scope = 'main') {
  await settle(page)
  // La página no se desplaza de lado: el lint por zonas no lo ve si lo que desborda es otra.
  const past = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
      .filter(
        (el) =>
          !el.parentElement || el.parentElement.getBoundingClientRect().right <= innerWidth + 1,
      )
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} → ${Math.round(el.getBoundingClientRect().right)}px`,
      ),
  )
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wide, `la página es más ancha que la ventana:\n${past.join('\n')}`).toBeLessThanOrEqual(0)
  const defects = await lintLayout(page, scope)
  expect(defects, formatDefects(defects)).toEqual([])
}

test('los nombres de prueba usan el máximo', () => {
  expect(ONE_WORD).toHaveLength(PROFILE_NAME_MAX)
  expect(MANY_WORDS).toHaveLength(PROFILE_NAME_MAX)
})

test.describe('/cuenta/personaje con un nombre de cuarenta caracteres', () => {
  for (const name of [ONE_WORD, MANY_WORDS]) {
    test(`«${name}» se lee en dos líneas y el lápiz no lo aprieta (UX-04)`, async ({
      playwright,
      browser,
    }) => {
      const { context, page } = await signedInBrowser(playwright, browser, {
        character: { name, server: 'Tal Kasha', gender: 'f', breedId: 4 },
      })

      for (const viewport of [PHONE, DESKTOP]) {
        await page.setViewportSize(viewport)
        await page.goto('/cuenta/personaje')
        const title = page.getByRole('heading', { level: 3, name })
        await expect(title).toBeVisible()

        // El nombre ocupa casi toda la fila, no una columna de letras, y nunca más de dos líneas.
        // Con el botón «Editar personaje» de texto, a 390 px le quedaba el 18 % de la fila.
        const box = await title.evaluate((el) => {
          const rect = el.getBoundingClientRect()
          const row = el.closest('.mb-char__view')!.getBoundingClientRect()
          const line = parseFloat(getComputedStyle(el).lineHeight)
          return { share: rect.width / row.width, lines: Math.round(rect.height / line) }
        })
        expect(box.share).toBeGreaterThan(0.45)
        expect(box.lines).toBeLessThanOrEqual(2)
        // Si no cabe en dos líneas, el nombre entero queda en el title.
        await expect(title).toHaveAttribute('title', name)

        // El botón es un icono redondo: su nombre accesible sigue siendo «Editar personaje».
        const edit = await page.getByRole('button', { name: 'Editar personaje' }).boundingBox()
        expect(edit?.width).toBeLessThanOrEqual(44)

        await expectCleanLayout(page)
      }
      await context.close()
    })
  }
})

/**
 * Un miembro Premium con tres personajes de nombre largo: el activo es ONE_WORD (el primero que
 * se crea) y los otros dos, WIDE y MANY_WORDS.
 */
async function premiumWithLongNames(
  playwright: Parameters<typeof newClient>[0],
  browser: Parameters<typeof signedInBrowser>[1],
) {
  const session = await signedInBrowser(playwright, browser, {
    character: { name: ONE_WORD, server: 'Tal Kasha', gender: 'f', breedId: 4 },
  })
  await grantPremium(session.email)
  const owner = await newClient(playwright, { cookie: session.cookie })
  for (const name of [WIDE, MANY_WORDS]) {
    const created = await owner.post('/api/personajes', {
      data: { name, server: 'Draconiros', gender: 'm', breedId: 9 },
    })
    if (created.status() !== 201) throw new Error(`No se creó ${name}: ${created.status()}`)
  }
  await owner.dispose()
  return session
}

test('la guía de una misión, con el equipo de nombres largos, no se ensancha (UX-05)', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithLongNames(playwright, browser)
  for (const viewport of [PHONE, DESKTOP]) {
    await page.setViewportSize(viewport)
    await page.goto(`/${seedGuide.slug}`)
    const group = page.getByRole('group', { name: 'Tus otros personajes' })
    await expect(group.getByRole('button', { name: new RegExp(`^${WIDE}:`) })).toBeVisible()
    await expectCleanLayout(page)
  }
  await context.close()
})

test('los comentarios con un nombre de cuarenta letras anchas no se salen (UX-06)', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const name = 'M'.repeat(PROFILE_NAME_MAX)
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name, server: 'Tal Kasha', gender: 'f', breedId: 4 },
  })
  const comments = page.locator('#comentarios')
  for (const viewport of [PHONE, DESKTOP]) {
    await page.setViewportSize(viewport)
    await page.goto(`/${seedGuide.slug}`)
    await comments.scrollIntoViewIfNeeded()
    await expect(comments.getByText('Cargando comentarios…')).toHaveCount(0)
    await expect(comments.getByText('Comentas como')).toContainText(name)
    if (viewport === PHONE) {
      await comments.getByLabel('Tu comentario').fill(`Un saludo largo ${Date.now()}`)
      await comments.getByRole('button', { name: 'Publicar' }).click()
      await expect(comments.getByText(`${name} (tú)`)).toBeVisible()
    }
    await expectCleanLayout(page, '#comentarios')
  }
  await context.close()
})

test('una checklist en grupo con nombres largos no se sale ni tapa el paso (UX-07)', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(150_000)
  const checklist = `/${seedChecklists.nebuloso.slug}`
  const owner = await signedInBrowser(playwright, browser, {
    character: { name: ONE_WORD, server: 'Tal Kasha', gender: 'f', breedId: 4 },
  })
  await grantPremium(owner.email)

  // El dueño crea el grupo desde la checklist y comparte el enlace.
  await owner.page.goto(checklist)
  await owner.page.locator('[data-gr-btn]').click()
  const panel = owner.page.locator('.gr-panel')
  await panel.getByRole('button', { name: 'Crear el grupo' }).click()
  const invite = new URL(await panel.locator('[data-gr-url]').inputValue()).pathname
  await panel.getByRole('button', { name: 'Listo' }).click()

  // Entra un segundo miembro de nombre largo y marca el paso 1.
  const guest = await signedInBrowser(playwright, browser, {
    character: { name: WIDE, server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await guest.page.goto(invite)
  await guest.page.getByRole('button', { name: 'Unirme al grupo' }).click()
  await expect(guest.page).toHaveURL(checklist)
  const saved = guest.page.waitForResponse(
    (r) => r.url().includes('/api/progress') && r.request().method() === 'POST' && r.ok(),
  )
  await guest.page.locator('[data-step-check="1"]').click()
  await saved
  await guest.context.close()

  const page = owner.page
  for (const viewport of [PHONE, DESKTOP]) {
    await page.setViewportSize(viewport)
    await page.goto(checklist)
    await expect(page.locator('.ck-row[data-n="1"] .gr-stack')).toBeVisible()
    await expectCleanLayout(page)

    // El detalle del paso, con «En el grupo» y sus nombres.
    await page.locator('.ck-rows [data-pick="1"]').click()
    await expect(page.locator('article#paso-1 .gr-dh')).toBeVisible()
    await expectCleanLayout(page, 'article#paso-1')
    const title = await page.locator('article#paso-1 .ck-dh__title').boundingBox()
    const detail = await page.locator('article#paso-1').boundingBox()
    expect(title!.x + title!.width).toBeLessThanOrEqual(detail!.x + detail!.width + 1)
  }
  await owner.context.close()
})

test('en el móvil, el panel del grupo es una hoja de abajo que se ve entera (UX-08)', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  // Con varios personajes el botón va dentro de «Progreso de» (`.ck-who`), que es donde el panel
  // salía recortado arriba.
  const { context, page } = await premiumWithLongNames(playwright, browser)
  await page.setViewportSize(PHONE)
  await page.goto(`/${seedChecklists.nebuloso.slug}`)
  const panel = page.locator('.gr-panel')

  /** El panel cabe en la pantalla, pegado abajo, y no tapa el botón que lo abrió. */
  async function expectSheet(title: string) {
    await expect(panel).toContainText(title)
    await settle(page)
    const box = (await panel.boundingBox())!
    expect(box.y, `«${title}» empieza dentro de la pantalla`).toBeGreaterThanOrEqual(0)
    expect(Math.round(box.y + box.height), `«${title}» llega al borde de abajo`).toBe(PHONE.height)
    await expect(panel.locator('.gr-panel__t')).toBeInViewport({ ratio: 1 })
  }

  await page.locator('[data-gr-btn]').click()
  await expectSheet('Hacer esta checklist en grupo')
  await panel.getByRole('button', { name: 'Crear el grupo' }).click()
  await expectSheet('Grupo creado')
  await panel.getByRole('button', { name: 'Listo' }).click()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()

  // Con el anuncio fijo de abajo (como lo pone adsScript()), el panel de gestionar el grupo.
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--ads-bottom', '100px')
  })
  await page.locator('[data-gr-btn]').click()
  await expect(panel).toBeVisible()
  await settle(page)
  const box = (await panel.boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(Math.round(box.y + box.height)).toBe(PHONE.height - 100)
  await context.close()
})

/**
 * Cada nombre del menú o del selector se lee entero: cabe en dos líneas o lleva el nombre en el
 * title. Dos nombres que empiezan igual no pueden quedar iguales (UX-13).
 */
async function expectReadableNames(page: Page, selector: string) {
  const names = await page.locator(selector).evaluateAll((nodes) =>
    nodes.map((el) => {
      const line = parseFloat(getComputedStyle(el).lineHeight)
      const lines = Math.round(el.getBoundingClientRect().height / line)
      const cut = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      return { text: el.textContent ?? '', title: el.getAttribute('title'), lines, cut }
    }),
  )
  expect(names.length).toBeGreaterThan(0)
  for (const name of names) {
    expect(name.lines, `«${name.text}» ocupa más de dos líneas`).toBeLessThanOrEqual(2)
    if (name.cut) expect(name.title, `«${name.text}» se corta sin title`).toBe(name.text)
  }
}

test('el menú de la cuenta y el selector leen los nombres largos (UX-13, UX-19)', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const { context, page } = await premiumWithLongNames(playwright, browser)
  for (const viewport of [PHONE, DESKTOP]) {
    await page.setViewportSize(viewport)

    // «Progreso de» en una checklist: el botón con el personaje activo y su lista.
    await page.goto(`/${seedChecklists.nebuloso.slug}`)
    const chip = page.locator('.ck-chip')
    await expect(chip).toContainText(ONE_WORD.slice(0, 6))
    await expectCleanLayout(page)
    await expectReadableNames(page, '.ck-chip__n')
    await chip.click()
    await expect(page.locator('.ck-who__pop')).toBeVisible()
    await expectCleanLayout(page, '.ck-who__pop')
    await expectReadableNames(page, '.ck-who-opt__x b')
    await page.keyboard.press('Escape')

    // El mismo selector en el planificador (UX-16).
    await page.goto('/planificador')
    await expect(page.locator('.plan-pick .ck-chip')).toBeVisible()
    await expectCleanLayout(page, '.plan-pick')
    await expectReadableNames(page, '.plan-pick .ck-chip__n')

    // El menú de la cuenta, con el personaje activo, y la lista detrás de «Cambiar».
    await page.locator('.acct-btn').click()
    const menu = page.locator('.acct-menu')
    await expect(menu.locator('.acct-now')).toBeVisible()
    await expectCleanLayout(page, '.acct-menu')
    await expectReadableNames(page, '.acct-now .acct-char__x b')
    await menu.locator('.acct-now').click()
    await expect(menu.getByRole('radio', { name: new RegExp(WIDE) })).toBeVisible()
    await settle(page)
    await expectCleanLayout(page, '.acct-pick')
    await expectReadableNames(page, '.acct-pick .acct-char__x b')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
  }
  await context.close()
})
