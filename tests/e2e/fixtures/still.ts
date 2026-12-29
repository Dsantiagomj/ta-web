import type { Page } from '@playwright/test'

/**
 * Espera a que la página esté quieta: axe mide el color con la opacidad del momento. No cuentan
 * los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban, ni lo que sigue al
 * desplazamiento (animation-timeline: view()), que solo se mueve cuando se mueve la página.
 */
export const still = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((one) => one.timeline === document.timeline)
      .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity)
      .every((one) => one.playState !== 'running'),
  )
