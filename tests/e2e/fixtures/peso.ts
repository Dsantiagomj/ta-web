import type { Page } from '@playwright/test'

/**
 * El JavaScript de la página, en KB de 1000 bytes y con 300 bytes de cabecera por archivo, como lo
 * cuenta Lighthouse. Por el tamaño del archivo: lo que ya estaba en la caché también cuenta. Sin lo
 * que la primera visita vuelve a pedir con `fetch` para guardarlo sin conexión.
 */
export const scripts = (page: Page) =>
  page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter(
        ({ name, initiatorType }) =>
          initiatorType !== 'fetch' && new URL(name).pathname.endsWith('.js'),
      )
      .map(({ name, encodedBodySize }) => ({ name, kb: (encodedBodySize + 300) / 1000 })),
  )

/** Todo el de la página, sumado. */
export const scriptKb = async (page: Page) =>
  (await scripts(page)).reduce((total, { kb }) => total + kb, 0)
