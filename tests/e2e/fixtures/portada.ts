import { expect, type Page } from '@playwright/test'

/** Abre la portada y espera a que la cabecera responda. */
export async function openHome(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

/**
 * Baja por la portada hasta que cada sección con vida ha arrancado (HomeIsland baja su trozo al
 * acercarse) y ha terminado de entrar: antes, un clic se pierde y axe mide un texto a medias.
 */
export async function wakeHome(page: Page): Promise<void> {
  for (const section of await page.locator('main > [data-home]').all()) {
    await section.evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await expect(section).toHaveAttribute('data-started', '')
    // Las herramientas pasan solas: quietas, su escena acaba.
    const pause = section.getByRole('button', { name: 'Pausar' })
    if (await pause.isVisible()) await pause.click()
    // «Adivina el monstruo» contesta a los cuatro segundos.
    await expect(
      section.locator('.scene-guess:not([data-end])').filter({ visible: true }),
    ).toHaveCount(0, { timeout: 8000 })
    await expect
      .poll(() =>
        section.evaluate(
          (node) =>
            node.getAnimations({ subtree: true }).filter((animation) => {
              const { endTime } = animation.effect!.getComputedTiming()
              // Las de la bajada y las que no acaban no cuentan.
              return (
                animation.timeline === document.timeline &&
                Number.isFinite(endTime) &&
                animation.playState !== 'finished'
              )
            }).length,
        ),
      )
      .toBe(0)
  }
}
