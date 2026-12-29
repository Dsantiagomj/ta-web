import { expect, test, type Page } from '@playwright/test'

import { ORIGIN, newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium, lapsePremium } from './fixtures/cuentas-premium'
import { seedGuide } from './seed/guides'

// Las notas en los pasos (PREM-12; DESIGN.md, Quest notes) contra el servidor con las cuentas
// encendidas. La guía es ISR: lleva `data-step` en cada paso y el hueco oculto de las notas; la
// isla llega con el menú de la cuenta y solo con sesión.
const GUIDE = `/${seedGuide.slug}`
const firstStep = (page: Page) => page.locator('li.qstep').first()
const notesSlot = (page: Page) => page.locator('[data-notes]')

test('sin cuenta: los pasos llevan su clave y no hay notas', async ({ page }) => {
  await page.goto(`${ORIGIN}${GUIDE}`)
  await expect(firstStep(page)).toHaveAttribute('data-step', /^[0-9a-f]{24}$/)
  await expect(notesSlot(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Añadir nota' })).toHaveCount(0)
})

test('con cuenta gratis: ninguna línea de notas; el único mensaje es el de «Encima del juego»', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(GUIDE)
  await expect(page.getByRole('region', { name: 'Esta guía, encima del juego' })).toContainText(
    'También la guardas sin conexión, con tus notas y sin anuncios.',
  )
  await expect(notesSlot(page)).toBeHidden()
  await expect(page.getByText('Con Premium te dejas notas en cada paso')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Añadir nota' })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Dejar una nota para la próxima vez' }),
  ).toHaveCount(0)
  await context.close()
})

test('con Premium: «Dejar una nota para la próxima vez» en el final y la nota de la guía se lee arriba', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(GUIDE)
  const end = page.locator('#fin')
  await end.getByRole('button', { name: 'Dejar una nota para la próxima vez' }).click()
  await end.getByRole('textbox').fill('Hacerla con Kiwi.')
  await end.getByRole('button', { name: 'Guardar' }).click()
  await expect(notesSlot(page)).toContainText('Hacerla con Kiwi.')
  await expect(end.getByRole('button', { name: 'Dejar una nota para la próxima vez' })).toHaveCount(
    0,
  )
  await notesSlot(page).getByRole('button', { name: 'Borrar' }).click()
  await expect(
    end.getByRole('button', { name: 'Dejar una nota para la próxima vez' }),
  ).toBeVisible()
  await context.close()
})

test('con Premium: la nota de un paso se guarda, sigue al volver y se borra; sin Premium solo se lee', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(GUIDE)

  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  const field = firstStep(page).getByLabel('Tu nota')
  await expect(field).toBeFocused()
  await field.fill('Emmy está en la segunda planta.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page)).toContainText('Emmy está en la segunda planta.')

  await page.reload()
  await expect(firstStep(page)).toContainText('Emmy está en la segunda planta.')
  await firstStep(page).getByRole('button', { name: 'Borrar' }).click()
  await expect(firstStep(page).getByRole('button', { name: 'Añadir nota' })).toBeFocused()
  await page.reload()
  await expect(firstStep(page).getByRole('button', { name: 'Añadir nota' })).toBeVisible()
  await expect(firstStep(page)).not.toContainText('Emmy está en la segunda planta.')

  // Premium terminado: la nota se sigue leyendo, con su candado, y no se cambia.
  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  await firstStep(page).getByLabel('Tu nota').fill('Llevar pociones.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  // «Editar» sale cuando el servidor ya la guardó. El texto no basta: también está en el campo
  // donde se escribe, y quitar el Premium antes de que llegue la petición la rechaza (403).
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toBeVisible()
  await expect(firstStep(page)).toContainText('Llevar pociones.')
  await lapsePremium(email)
  await page.reload()
  await expect(firstStep(page)).toContainText('Llevar pociones.')
  await expect(
    firstStep(page).getByRole('button', {
      name: 'Bloqueado: sin Premium puedes leer tus notas, pero no cambiarlas.',
    }),
  ).toBeVisible()
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toHaveCount(0)
  await context.close()
})

// La petición de guardar sigue aunque la página se vaya (`keepalive`): antes, cerrar la pestaña
// justo después de «Guardar» o de «Borrar» la cortaba y el cambio se perdía sin avisar.
test('cerrar la pestaña justo después de «Guardar» o «Borrar» no pierde el cambio', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(GUIDE)
  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  await firstStep(page).getByLabel('Tu nota').fill('Emmy está en la segunda planta.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await page.close()

  const again = await context.newPage()
  /** Lo guardado en la cuenta: la petición puede terminar después de cerrar la pestaña. */
  const saved = async () => {
    await again.goto(GUIDE)
    const buttons = firstStep(again).locator('.nt').getByRole('button')
    await buttons.first().waitFor()
    return firstStep(again).locator('.nt__txt').allTextContents()
  }
  await expect.poll(saved).toEqual(['Emmy está en la segunda planta.'])

  await firstStep(again).getByRole('button', { name: 'Borrar' }).click()
  await again.close()
  const last = await context.newPage()
  await expect
    .poll(async () => {
      await last.goto(GUIDE)
      await firstStep(last).locator('.nt').getByRole('button').first().waitFor()
      return firstStep(last).getByRole('button', { name: 'Añadir nota' }).count()
    })
    .toBe(1)
  await context.close()
})

test('la nota es de la cuenta: con otro personaje es la misma, y se cambia igual', async ({
  playwright,
  browser,
}) => {
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await owner.dispose()
  expect(created.status()).toBe(201)

  await page.goto(GUIDE)
  await firstStep(page).getByRole('button', { name: 'Añadir nota' }).click()
  await firstStep(page).getByLabel('Tu nota').fill('Escrita con Lin.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toBeVisible()

  // Se cambia a Kiwi en el menú de la cuenta, sin salir de la guía: la nota sigue y no se vuelve a
  // pedir.
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/notas')) asked.push(request.url())
  })
  const menu = page.locator('.acct-menu')
  await page.locator('.acct-btn').click()
  await menu.locator('.acct-now').click()
  await menu.getByRole('radio', { name: /Kiwi/ }).click()
  await expect(page.locator('.toast[data-visible]')).toContainText('Kiwi')
  await page.keyboard.press('Escape')
  await expect(firstStep(page)).toContainText('Escrita con Lin.')
  await firstStep(page).getByRole('button', { name: 'Editar' }).click()
  expect(asked).toEqual([])
  await firstStep(page).getByLabel('Tu nota').fill('Cambiada con Kiwi.')
  await firstStep(page).getByRole('button', { name: 'Guardar' }).click()
  await expect(firstStep(page).getByRole('button', { name: 'Editar' })).toBeVisible()
  await page.reload()
  await expect(firstStep(page)).toContainText('Cambiada con Kiwi.')
  await expect(firstStep(page)).not.toContainText('Escrita con Lin.')
  await context.close()
})

/**
 * Los lápices que pisan algo que se lee o se pulsa (texto, capturas, chips, enlaces) en cualquier
 * paso, los que no se pueden pulsar enteros o se llevan los clics de lo que tienen cerca, y los
 * pasos cuya caja cambia al quitar las notas de la página.
 */
const pencilTrouble = (page: Page) =>
  page.evaluate(() => {
    const steps = [...document.querySelectorAll<HTMLElement>('li.qstep')]
    const content = steps.flatMap((step, index) => {
      const body = step.querySelector('.qstep__body')!
      const rects = [
        ...body.querySelectorAll('img, iframe, video, a, button, .callout, .torre'),
      ].flatMap((el) =>
        [...el.getClientRects()].map((rect) => ({
          rect,
          what: `paso ${index + 1}, ${el.tagName}`,
        })),
      )
      const texts = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
      while (texts.nextNode()) {
        if (!texts.currentNode.textContent?.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(texts.currentNode)
        for (const rect of range.getClientRects())
          rects.push({ rect, what: `paso ${index + 1}, «${range.toString().slice(0, 30)}»` })
      }
      return rects.filter(({ rect }) => rect.width > 0 && rect.height > 0)
    })
    const pencils = [...document.querySelectorAll('.nt__pen')]
    const over = pencils.flatMap((pencil, index) => {
      const pen = pencil.getBoundingClientRect()
      const outside = pen.left < 0 || pen.right > document.documentElement.clientWidth
      return [
        ...(outside ? [`lápiz ${index + 1}: fuera de la pantalla`] : []),
        ...content
          .filter(
            ({ rect }) =>
              rect.left < pen.right - 0.5 &&
              rect.right > pen.left + 0.5 &&
              rect.top < pen.bottom - 0.5 &&
              rect.bottom > pen.top + 0.5,
          )
          .map(({ what }) => `lápiz ${index + 1} sobre ${what}`),
      ]
    })
    // Dónde cae un clic (a 2 px del borde, por el redondeo a píxeles): cada lápiz, en el centro de la pantalla para que no lo tape una barra fija.
    const clicks = pencils.flatMap((pencil, index) => {
      pencil.scrollIntoView({ block: 'center', behavior: 'instant' })
      const pen = pencil.getBoundingClientRect()
      const middle = (pen.left + pen.right) / 2
      const hit = (x: number, y: number) => document.elementFromPoint(x, y)?.closest('.nt__pen')
      const covered = [pen.top + 2, (pen.top + pen.bottom) / 2, pen.bottom - 2].some(
        (y) => hit(middle, y) !== pencil,
      )
      const near = [...document.querySelectorAll('.qstep__body > *')].flatMap((el) => {
        const box = el.getBoundingClientRect()
        if (box.bottom < pen.top - 60 || box.top > pen.bottom + 60) return []
        const x = Math.min(Math.max(middle, box.left + 1), box.right - 1)
        return [box.top + 2, box.bottom - 2].filter((y) => hit(x, y)).map(() => el.tagName)
      })
      return [
        ...(covered ? [`lápiz ${index + 1}: no se pulsa entero`] : []),
        ...near.map((what) => `lápiz ${index + 1}: se lleva el clic de ${what}`),
      ]
    })
    const boxes = () => steps.map((step) => [step.offsetTop, step.offsetHeight].join())
    const withNotes = boxes()
    const slots = [...document.querySelectorAll<HTMLElement>('li.qstep > .nt')]
    for (const slot of slots) slot.style.display = 'none'
    const without = boxes()
    for (const slot of slots) slot.style.removeProperty('display')
    return {
      pencils: pencils.length === steps.length,
      over: [...new Set(over)],
      clicks: [...new Set(clicks)],
      moved: withNotes.filter((box, index) => box !== without[index]),
    }
  })

const LONG =
  'Vas a empezar hablando con el primero que veas junto a la puerta y, cuando termine de contarte lo suyo, tendrás que volver por donde viniste para recoger lo que dejaste en la entrada de la mina.'

for (const path of [GUIDE, `/compacto/${seedGuide.slug}`]) {
  test(`el lápiz no pisa el texto ni las capturas de ningún paso, ni los mueve: ${path}`, async ({
    playwright,
    browser,
  }) => {
    const { context, page, email } = await signedInBrowser(playwright, browser)
    await grantPremium(email)
    await page.goto(path)
    await expect(firstStep(page).getByRole('button', { name: 'Añadir nota' })).toBeVisible()
    // Se mide la página quieta, con la zona de toque del dedo (2.75rem), que es la más grande. No vale
    // pedir movimiento reducido: ahí todo dura 0.01ms, y tras cambiar el ancho se leería el tamaño anterior.
    await page.addStyleTag({
      content: `.hit-target::after { height: max(100%, 2.75rem) }
        *, *::before, *::after { animation: none !important; transition: none !important }
        *::details-content { transition: none !important }`,
    })
    // Las capturas de la compacta van plegadas: abiertas es cuando pueden estorbar.
    await page.evaluate(() => {
      for (const fold of document.querySelectorAll<HTMLDetailsElement>('.qstep details'))
        fold.open = true
    })

    // Como están (una línea, capturas, un aviso, posiciones al final); con el primer párrafo largo; y
    // con el paso empezando por lo que sea que lleve debajo del texto (captura, aviso, consejo).
    const shapes = {
      'como están': () => {},
      'texto largo': (text: string) => {
        for (const p of document.querySelectorAll('.qstep__body > p:first-child'))
          p.textContent = text
      },
      'solo una línea': () => {
        for (const body of document.querySelectorAll('.qstep__body'))
          if (body.children.length > 1 && body.querySelector('p:first-child'))
            body.firstElementChild!.textContent = 'Vas a empezar'
      },
      'sin texto delante': () => {
        for (const body of document.querySelectorAll('.qstep__body'))
          if (body.children.length > 1) body.firstElementChild!.remove()
      },
    }
    for (const [shape, apply] of Object.entries(shapes)) {
      await page.evaluate(apply, LONG)
      for (const width of [320, 390, 600, 700, 768, 820, 900, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 900 })
        expect(await pencilTrouble(page), `${shape}, a ${width} px`).toEqual({
          pencils: true,
          over: [],
          clicks: [],
          moved: [],
        })
      }
    }
    await context.close()
  })
}
