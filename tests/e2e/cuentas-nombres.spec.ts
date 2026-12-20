import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { formatDefects, lintLayout } from './layout-lint'
import { seedGuide } from './seed/guides'

// Los nombres más largos que admite una cuenta (UX-19 de docs/research/ui-audit-backlog.md):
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
