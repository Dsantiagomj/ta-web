import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { formatDefects, lintLayout } from './layout-lint'

// Los nombres más largos que admite una cuenta (UX-19 de docs/research/ui-audit-backlog.md):
// cuarenta caracteres, de una sola palabra o de varias. Ninguna vista de miembro puede
// ensanchar la página, partir el nombre letra a letra ni taparlo con sus botones.

/** PROFILE_NAME_MAX de src/lib/members/profiles.ts (importarlo arrastra el módulo de la app). */
const PROFILE_NAME_MAX = 40

/** Una sola palabra: no tiene dónde partirse. */
const ONE_WORD = 'Rhea-Xx-La-Destructora-Del-Mundo-Doce-12'
/** Varias palabras: en una columna estrecha sale una por línea. */
const MANY_WORDS = 'La Señora de los Cuarenta Caracteres Oro'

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
