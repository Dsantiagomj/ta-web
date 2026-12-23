import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { ORIGIN, memberCookies, newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { seedGuide } from './seed/guides'

// El tablero en vivo (C1): lo que hace una persona le llega a la otra con la página abierta, sin
// recargar. Son dos cuentas en dos navegadores. Va con anuncios de su propio servidor del juego, porque
// las otras pruebas del tablero corren a la vez.

const QUEST = '1976'
const SERVER = 'Orukam'
const GUIDE = `/${seedGuide.slug}`
const LIVE = '/api/en-vivo'
type Playwright = Parameters<typeof newClient>[0]

test.afterEach(({ playwright }) => removePublished(playwright))

/** Recargar la página borraría esta marca. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { __sinRecargar: true }))
const unreloaded = (page: Page) =>
  expect(page.evaluate(() => '__sinRecargar' in window)).resolves.toBe(true)

/** Abre la dirección y espera a que el canal esté en marcha. */
async function goLive(page: Page, url: string) {
  const live = page.waitForResponse((response) => new URL(response.url()).pathname === LIVE)
  await page.goto(url)
  expect((await live).status()).toBe(200)
  await mark(page)
}

/** La sesión de quien publicó, en su propio navegador. */
async function browserOf(browser: Browser, cookie: string): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ baseURL: ORIGIN })
  await context.addCookies(memberCookies(cookie))
  return [context, await context.newPage()]
}

async function api(
  playwright: Playwright,
  cookie: string,
  run: (client: Awaited<ReturnType<typeof newClient>>) => Promise<{ status(): number }>,
) {
  const client = await newClient(playwright, { cookie })
  const status = (await run(client)).status()
  await client.dispose()
  expect(status).toBeLessThan(300)
}
const say = (playwright: Playwright, cookie: string, post: string, body: string, more = {}) =>
  api(playwright, cookie, (client) =>
    client.post(`/api/tablero/${post}/mensajes`, { data: { body, ...more } }),
  )
async function profileOf(playwright: Playwright, cookie: string): Promise<string> {
  const client = await newClient(playwright, { cookie })
  const me = (await (await client.get('/api/me')).json()) as { profiles: { id: string }[] }
  await client.dispose()
  return me.profiles[0]!.id
}

const kiwi = { name: 'Kiwi', server: SERVER, gender: 'm', breedId: 8 }
const nara = { name: 'Nara', server: SERVER, gender: 'f', breedId: 4 }

test('la petición, la respuesta y «te sumó» llegan sin recargar', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const { id, cookie } = await publish(playwright, browser, kiwi, { ref: QUEST, needed: 1 })
  const [context, author] = await browserOf(browser, cookie)
  await goLive(author, `/tablero?ver=mios&anuncio=${id}`)
  const his = author.locator('.tb-panes__r')
  await expect(his).toContainText('Aún no responde nadie.')

  const other = await signedInBrowser(playwright, browser, { character: nara })
  await goLive(other.page, `/tablero?anuncio=${id}`)
  const hers = other.page.locator('.tb-panes__r')
  await hers.getByLabel('Tu nivel').fill('200')
  await hers.getByRole('button', { name: 'Quiero unirme' }).click()

  // Quien publicó: la petición, en su conversación y en la lista de al lado.
  const waiting = author.getByRole('list', { name: 'Puedes sumar al grupo' })
  await expect(waiting).toContainText('Nara quiere unirse')
  await expect(author.locator(`[data-post="${id}"]`)).toContainText('Puedes sumar a Nara')

  // Un mensaje de cada lado, con lo que se está escribiendo intacto.
  await hers.getByLabel('Tu mensaje').fill('A medias')
  await his.getByLabel('Tu mensaje').fill('¿Te va bien a las nueve?')
  await his.getByRole('button', { name: 'Enviar' }).click()
  await expect(hers.locator('.tb-msgs')).toContainText('¿Te va bien a las nueve?')
  await expect(hers.getByLabel('Tu mensaje')).toHaveValue('A medias')
  await hers.getByLabel('Tu mensaje').fill('Perfecto, allí estoy.')
  await hers.getByRole('button', { name: 'Enviar' }).click()
  await expect(his.locator('.tb-msgs')).toContainText('Perfecto, allí estoy.')

  await waiting.getByRole('button', { name: 'Sumar a Nara' }).click()
  await expect(hers.locator('.tb-msgs')).toContainText('Kiwi te sumó al grupo')
  await expect(hers).not.toContainText('Le pediste a Kiwi')

  await unreloaded(author)
  await unreloaded(other.page)
  // Lo que se leyó en vivo quedó leído: en la página siguiente no hay ni punto ni aviso.
  await goLive(other.page, '/novedades')
  await expect(other.page.locator('.acct-btn')).toBeVisible()
  await expect(other.page.locator('.acct-dot')).toHaveCount(0)
  await expect(other.page.locator('.tb-ping[data-visible]')).toHaveCount(0)
  await context.close()
  await other.context.close()
})

test('en otra página sale el aviso, una vez, y con la conversación abierta en el panel, ninguno', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const { id, cookie } = await publish(playwright, browser, kiwi, { ref: QUEST, needed: 1 })
  const {
    context,
    page,
    cookie: hers,
  } = await signedInBrowser(playwright, browser, {
    character: nara,
  })
  const profileId = await profileOf(playwright, hers)
  await say(playwright, hers, id, 'Quiero unirme al grupo.', { profileId, level: 200 })

  await page.setViewportSize({ width: 1440, height: 900 })
  await goLive(page, GUIDE)
  await expect(page.locator('.acct-dot')).toHaveCount(0)
  await say(playwright, cookie, id, 'Ya eres de los nuestros.')
  const notice = page.getByRole('region', { name: 'Aviso del tablero' })
  await expect(notice).toContainText('Kiwi te respondió')
  await expect(notice).toContainText('Ya eres de los nuestros.')
  await expect(page.locator('.acct-dot')).toBeVisible()
  await notice.getByRole('button', { name: 'Luego' }).click()

  // Con la conversación delante, el mensaje entra en ella y no sale ningún aviso.
  await page.locator('.tb-open').first().click()
  const panel = page.getByRole('dialog', { name: 'Buscar gente' })
  await panel.getByRole('button', { name: 'Los míos' }).click()
  await panel.locator(`[data-post="${id}"] button`).first().click()
  await expect(panel.locator('.tb-msgs')).toContainText('Ya eres de los nuestros.')
  await expect(page.locator('.acct-dot')).toHaveCount(0)
  await say(playwright, cookie, id, 'Mañana a las diez.')
  await expect(panel.locator('.tb-msgs')).toContainText('Mañana a las diez.')
  await api(playwright, cookie, (client) =>
    client.patch(`/api/tablero/${id}`, { data: { action: 'join', personId: profileId } }),
  )
  await expect(panel.locator('.tb-msgs')).toContainText('Kiwi te sumó al grupo')
  // Lo último que se pide tras cada cambio son las listas: con ellas al día, ya no falta nada.
  await expect(page.locator('.acct-dot')).toHaveCount(0)
  await expect(page.locator('.tb-ping[data-visible]')).toHaveCount(0)
  await unreloaded(page)

  await goLive(page, '/novedades')
  await expect(page.locator('.tb-ping[data-visible]')).toHaveCount(0)
  await context.close()
})

test('tras un corte no se pierde nada: al volver la red llega lo de entretanto', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(120_000)
  const { id, cookie } = await publish(playwright, browser, kiwi, { ref: QUEST, needed: 1 })
  const {
    context,
    page,
    cookie: hers,
  } = await signedInBrowser(playwright, browser, {
    character: nara,
  })
  const profileId = await profileOf(playwright, hers)
  await say(playwright, hers, id, 'Hola.', { profileId, level: 200 })
  await goLive(page, `/tablero?anuncio=${id}`)
  const thread = page.locator('.tb-panes__r .tb-msgs')
  await say(playwright, cookie, id, 'Antes del corte.')
  await expect(thread).toContainText('Antes del corte.')

  // Se va la red: la conexión se cae, y lo que se escribe entretanto no tiene por dónde llegar.
  await context.setOffline(true)
  await say(playwright, cookie, id, 'Durante el corte, uno.')
  await say(playwright, cookie, id, 'Durante el corte, dos.')
  await page.waitForTimeout(1500)
  await expect(thread).not.toContainText('Durante el corte')

  await context.setOffline(false)
  await expect(thread).toContainText('Durante el corte, uno.', { timeout: 20_000 })
  await expect(thread).toContainText('Durante el corte, dos.')
  await unreloaded(page)
  await say(playwright, cookie, id, 'Después del corte.')
  await expect(thread).toContainText('Después del corte.')
  await context.close()
})

/** Lo que manda el canal a esta página, sin que la página tenga que hacer nada con ello. */
async function listen(page: Page): Promise<() => Promise<string[]>> {
  await page.goto('/novedades')
  await page.evaluate(async (url) => {
    const heard: string[] = []
    Object.assign(window, { __oido: heard })
    const source = new EventSource(url)
    source.addEventListener('cambio', ({ data }) =>
      heard.push((JSON.parse(data) as { id: string }).id),
    )
    await new Promise((done) => source.addEventListener('listo', done, { once: true }))
  }, LIVE)
  return () => page.evaluate(() => (window as unknown as { __oido: string[] }).__oido)
}

test('quien no está en la conversación no se entera, y quien está bloqueado no avisa', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(150_000)
  const { id, cookie } = await publish(playwright, browser, kiwi, { ref: QUEST, needed: 3 })
  const [authors, author] = await browserOf(browser, cookie)
  const inside = await signedInBrowser(playwright, browser, { character: nara })
  const stranger = await signedInBrowser(playwright, browser, {
    character: { ...nara, name: 'Nox' },
  })
  const his = await listen(author)
  const outside = await listen(stranger.page)
  const profileId = await profileOf(playwright, inside.cookie)
  await say(playwright, inside.cookie, id, 'Hola.', { profileId, level: 200 })
  await expect.poll(his).toEqual([id])

  // Kiwi bloquea a Nara: lo que Nara escriba a partir de ahora no le suena.
  await api(playwright, cookie, (client) => client.put(`/api/tablero/bloqueos/${profileId}`))
  const client = await newClient(playwright, { cookie: inside.cookie })
  await client.post(`/api/tablero/${id}/mensajes`, { data: { body: '¿Sigues ahí?' } })
  await client.dispose()

  // Otra persona escribe: su aviso llega después, así que el de Nara ya habría llegado.
  const third = await signedInBrowser(playwright, browser, { character: { ...nara, name: 'Lin' } })
  await say(playwright, third.cookie, id, 'Me apunto.', {
    profileId: await profileOf(playwright, third.cookie),
    level: 200,
  })
  await expect.poll(his).toEqual([id, id])
  expect(await outside()).toEqual([])
  for (const one of [authors, inside.context, stranger.context, third.context]) await one.close()
})

// Baja con la página ya cargada, así que la medida del botón (cuentas-tablero.spec.ts) no lo cuenta.
test('el código del canal pesa 2,5 KB como mucho, y llega después de la página', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  const scripts = () =>
    page.evaluate(() =>
      (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
        .filter(({ name }) => new URL(name).pathname.endsWith('.js'))
        .map(({ name, transferSize }) => ({ name, size: transferSize })),
    )
  const live = page.waitForRequest((request) => new URL(request.url()).pathname === LIVE)
  await page.goto('/novedades', { waitUntil: 'networkidle' })
  const before = new Set((await scripts()).map(({ name }) => name))
  await live
  const later = (await scripts()).filter(({ name }) => !before.has(name))
  expect(later.length).toBeGreaterThan(0)
  expect(later.reduce((total, { size }) => total + size, 0)).toBeLessThanOrEqual(2500)
  await context.close()
})

test('sin cuenta no hay canal: ni se pide ni se baja su código', async ({ page, request }) => {
  expect((await request.get(LIVE)).status()).toBe(401)
  const asked: string[] = []
  const code: Promise<string>[] = []
  page.on('request', (one) => asked.push(new URL(one.url()).pathname))
  page.on('response', (one) => {
    if (new URL(one.url()).pathname.endsWith('.js')) code.push(one.text().catch(() => ''))
  })
  await page.goto(GUIDE, { waitUntil: 'networkidle' })
  await page.waitForTimeout(4000)
  expect(asked).not.toContain(LIVE)
  expect((await Promise.all(code)).some((text) => text.includes(LIVE))).toBe(false)
})
