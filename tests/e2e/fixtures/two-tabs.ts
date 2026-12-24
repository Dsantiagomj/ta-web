import type { Page } from '@playwright/test'

/** La casilla de un paso en la lista de una checklist. */
export const stepBox = (page: Page, n: number) =>
  page.getByRole('checkbox', { name: `Paso ${n} hecho` })

/** Cuántos pasos hay hechos en lo guardado en el navegador. */
export const savedSteps = (page: Page) =>
  page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('ta-web:progress') ?? '{}') as {
      steps?: Record<string, { done: boolean }>
    }
    return Object.values(saved.steps ?? {}).filter((step) => step.done).length
  })

/** Marca el paso `n` a la hora `when`, afinando la espera: un clic de Playwright tarda más que el choque. */
const markAt = (page: Page, n: number, when: number) =>
  page.evaluate(
    ([step, time]) =>
      new Promise<void>((done) => {
        const box = document.querySelector<HTMLInputElement>(
          `input[aria-label="Paso ${step} hecho"]`,
        )!
        setTimeout(
          () => {
            while (Date.now() < time);
            box.click()
            done()
          },
          Math.max(0, time - Date.now() - 20),
        )
      }),
    [n, when] as const,
  )

/** El paso 1 en una pestaña y el 2 en la otra, con `gap` ms entre los dos. */
export async function markInBothTabs(first: Page, second: Page, gap: number): Promise<void> {
  const when = Date.now() + 200
  await Promise.all([markAt(first, 1, when), markAt(second, 2, when + gap)])
}
