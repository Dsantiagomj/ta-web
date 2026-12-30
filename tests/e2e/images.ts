import { expect, type Locator } from '@playwright/test'

/**
 * Espera a que la imagen haya llegado y tenga píxeles. `naturalWidth` vale 0 mientras viene de
 * camino, y las diferidas (`loading="lazy"`) no se piden hasta que se acercan a la pantalla: leerlo
 * una sola vez falla cuando el servidor va cargado.
 */
export async function expectImageLoaded(image: Locator) {
  // Sin scrollIntoViewIfNeeded, que espera a que se quede quieta: quien da la misión nunca para.
  await image.evaluate((img) => img.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0)
}
