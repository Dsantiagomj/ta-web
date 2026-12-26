import { expect, type Page } from '@playwright/test'

/**
 * Con los ajustes de «Encima del juego» abiertos, Tab no llega a lo que tapan. Da más vueltas que
 * controles tiene el panel, hacia los dos lados.
 */
export async function expectFocusInSettings(overlay: Page) {
  const outside: string[] = []
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 8; i++) {
      await overlay.keyboard.press(key)
      const where = await overlay.evaluate(() => {
        const at = document.activeElement
        return at?.closest('.ov') && !at.closest('.ovset') ? at.outerHTML.slice(0, 120) : null
      })
      if (where) outside.push(where)
    }
  }
  expect(outside).toEqual([])
}
