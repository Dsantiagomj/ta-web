import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { publish, removePublished } from './fixtures/cuentas-tablero'

// Pedir entrar en un grupo del tablero (C1): quien lee lo pide con un botón, queda pendiente, y el
// autor lo suma desde la tarjeta de su anuncio. Va en un servidor que no usan las otras pruebas del
// tablero, porque corren a la vez y cuentan los anuncios.

const QUEST = '1976'
test.afterEach(({ playwright }) => removePublished(playwright))

test('se pide entrar con un botón, y el autor suma desde su anuncio', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const kiwi = { name: 'Kiwi', server: 'Dakal', gender: 'm', breedId: 8 }
  const post = { ref: QUEST, needed: 1, body: 'A las nueve.' }
  const { id, cookie } = await publish(playwright, browser, kiwi, post)
  const nara = await signedInBrowser(playwright, browser, {
    character: { name: 'Nara', server: 'Dakal', gender: 'f', breedId: 4 },
  })
  await nara.page.goto(`/tablero?anuncio=${id}`)
  const seen = nara.page.locator('.tb-panes__r')
  await seen.getByLabel('Tu nivel, de 1 a 200').fill('201')
  await expect(seen.getByRole('alert')).toHaveText('Pon tu nivel, de 1 a 200.')
  await seen.getByLabel('Tu nivel').fill('200')
  await seen.getByRole('button', { name: 'Quiero unirme' }).click()
  await expect(seen).toContainText('Le pediste a Kiwi unirte al grupo.')
  await expect(seen.getByRole('button', { name: 'Quiero unirme' })).toHaveCount(0)

  const context = await browser.newContext()
  const [name, ...rest] = cookie.split(';')[0]!.split('=')
  const { origin } = new URL(nara.page.url())
  // Nara se va a otra página: con la conversación delante, lo leería ahí sin ningún aviso.
  await nara.page.goto('/')
  await context.addCookies([
    { name: name!, value: rest.join('='), url: origin },
    { name: 'ta-member', value: '1', url: origin },
  ])
  const author = await context.newPage()
  await author.goto('/tablero?ver=mios')
  await expect(author.locator(`[data-post="${id}"]`)).toContainText('Puedes sumar a Nara')
  await author.goto(`/tablero?ver=mios&anuncio=${id}`)
  const waiting = author.getByRole('list', { name: 'Puedes sumar al grupo' })
  await expect(waiting).toContainText('Nara quiere unirse')
  await waiting.getByRole('button', { name: 'Sumar a Nara' }).click()
  await expect(author.locator('.tb-panes__r')).toContainText('Grupo completo.')
  await expect(waiting).toHaveCount(0)

  // Se lo dice la web sin recargar, una vez.
  const notice = nara.page.getByRole('region', { name: 'Aviso del tablero' })
  await expect(notice).toContainText('Kiwi te sumó al grupo')
  await notice.getByRole('link', { name: 'Abrir' }).click()
  await expect(seen).toContainText('Kiwi te sumó al grupo')
  await expect(seen).not.toContainText('Le pediste a Kiwi')
  await nara.page.goto('/')
  await expect(nara.page.locator('.acct-btn')).toBeVisible()
  await expect(notice).toHaveCount(0)
  await context.close()
  await nara.context.close()
})
