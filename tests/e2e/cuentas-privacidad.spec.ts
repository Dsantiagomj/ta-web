import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

import { codeFor, newClient, signIn } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { openDeleteDialog, privacidadUrl, signedInMember } from './fixtures/cuentas-privacidad'

// AUTH-11 (S1, S3) y SA-03: /cuenta/privacidad contra el servidor de producción de las pruebas
// de cuentas: la lista de sesiones, la descarga de los datos y la eliminación de la cuenta (las
// dos con el código del correo), con un miembro de verdad y un navegador.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test('sin sesión, /cuenta/privacidad lleva a /entrar con el destino de vuelta', async ({
  page,
}) => {
  await page.goto(privacidadUrl)
  await expect(page).toHaveURL(/\/entrar\?next=%2Fcuenta%2Fprivacidad$/)
})

// Lo que la cuenta deja en el navegador además del progreso (account-traces.ts).
const TRACES = {
  'ta-web:resume': '{"v":1,"by":{}}',
  'ta-encima:tamano': '2',
  'ta-encima-ajustes': '{"shots":"wide"}',
  'ta-encima:una-guia': '4',
  'ta-web:checklist-settings': '{"size":"3"}',
  'ta-web:almanax': '{"count":40}',
  'ta-web:offline': '{"on":true,"guides":{}}',
}
const leaveTraces = (page: Page) =>
  page.evaluate(async (traces) => {
    for (const [key, value] of Object.entries(traces)) localStorage.setItem(key, value)
    await (await caches.open('ta-offline-pages-v1')).put('/una-guia', new Response('copia'))
  }, TRACES)
const tracesLeft = (page: Page) =>
  page.evaluate(
    async (keys) => [
      ...keys.filter((key) => localStorage.getItem(key) !== null),
      ...(await caches.keys()),
    ],
    Object.keys(TRACES),
  )

const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )

test('la pestaña enseña la sesión actual y no tiene errores de accesibilidad, ni con el diálogo abierto', async ({
  context,
  page,
  playwright,
}) => {
  await signedInMember(playwright, context)
  await page.goto(privacidadUrl)

  const sessions = page.getByRole('list', { name: 'Sesiones abiertas' })
  // El enlace de verificación ya abre una sesión y el fixture entra otra vez: puede haber más de
  // una, pero solo una es esta.
  await expect(sessions.getByRole('listitem').first()).toBeVisible()
  await expect(sessions.getByText('Esta sesión')).toHaveCount(1)
  // Cada sesión se cierra con el botón de todos: no hay uno por sesión.
  await expect(sessions.getByRole('button')).toHaveCount(0)
  // El panel entra con una animación: a medio camino axe mide colores mezclados.
  await settled(page)
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([])

  const dialog = await openDeleteDialog(page)
  await settled(page)
  // Con el diálogo modal abierto, lo de detrás queda inerte bajo el fondo atenuado (que además
  // se anima): se mira el diálogo, que es lo que se puede usar.
  expect(
    (await new AxeBuilder({ page }).include('dialog[open]').withTags(WCAG).analyze()).violations,
  ).toEqual([])
  // Escape cierra el diálogo y el foco vuelve al botón que lo abrió.
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Eliminar mi cuenta…' })).toBeFocused()
})

test('las secciones son tarjetas con aire y «Eliminar la cuenta» lleva el borde de peligro', async ({
  context,
  page,
  playwright,
}) => {
  await signedInMember(playwright, context)
  await page.goto(privacidadUrl)
  const look = (name: string) =>
    page.getByRole('region', { name }).evaluate((card) => {
      const { paddingTop, rowGap, borderTopLeftRadius, borderTopColor } = getComputedStyle(card)
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const rem = (size: string) => Number((parseFloat(size) / root).toFixed(3))
      return {
        padding: rem(paddingTop),
        gap: rem(rowGap),
        radius: rem(borderTopLeftRadius),
        border: borderTopColor,
      }
    })

  const sessions = await look('Sesiones abiertas')
  const danger = await look('Eliminar la cuenta')
  for (const card of [sessions, danger]) {
    expect(card).toMatchObject({ padding: 1.5, gap: 1.25, radius: 1.25 })
  }
  expect(danger.border).not.toBe(sessions.border)

  // «Tus datos»: el botón no va pegado al texto, y el aviso vacío no deja un hueco debajo.
  const data = page.getByRole('region', { name: 'Tus datos' })
  const gaps = await data.evaluate((card) => {
    const button = card.querySelector('button')!.getBoundingClientRect()
    const hint = card.querySelector('.mb-field__hint')!.getBoundingClientRect()
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return {
      above: (button.top - hint.bottom) / root,
      below: (card.getBoundingClientRect().bottom - button.bottom) / root,
    }
  })
  expect(gaps.above).toBeCloseTo(1, 1)
  expect(gaps.below).toBeLessThan(1.7)
})

test('«Descargar mis datos» baja un JSON con los datos del miembro y ningún secreto', async ({
  context,
  page,
  playwright,
}) => {
  const { email } = await signedInMember(playwright, context)
  await page.goto(privacidadUrl)

  const card = page.getByRole('region', { name: 'Tus datos' })
  await card.getByRole('button', { name: 'Enviarme el código' }).click()
  await card.getByLabel('Código del correo').fill(await codeFor(email, 'export-code'))
  const download = page.waitForEvent('download')
  await card.getByRole('button', { name: 'Descargar mis datos' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^torrente-arcano-mis-datos-\d{4}-\d{2}-\d{2}\.json$/)

  const text = readFileSync(await file.path(), 'utf8')
  const data = JSON.parse(text) as {
    member: { email: string }
    linkedProviders: { providerId: string }[]
    sessions: unknown[]
  }
  expect(data.member.email).toBe(email)
  expect(data.linkedProviders.map((provider) => provider.providerId)).toEqual(['credential'])
  // La del enlace de verificación y la del fixture.
  expect(data.sessions.length).toBeGreaterThanOrEqual(1)
  expect(text).not.toMatch(/"(password|token|accessToken|refreshToken|idToken)"/)
  await expect(page.getByText('Archivo descargado.')).toBeVisible()
})

test('eliminar la cuenta con el código del correo la borra, cierra la sesión y no deja volver a entrar', async ({
  context,
  page,
  playwright,
}) => {
  const { email, password } = await signedInMember(playwright, context)
  await page.goto(privacidadUrl)
  const dialog = await openDeleteDialog(page)
  const confirm = dialog.getByRole('button', { name: 'Eliminar para siempre' })

  await expect(confirm).toBeDisabled()
  await expect(dialog.getByLabel('Tu contraseña')).toHaveCount(0)
  await dialog.getByLabel(`Escribe ${email} para confirmar`).fill(email)
  await dialog.getByRole('button', { name: 'Enviarme el código' }).click()
  const code = await codeFor(email, 'delete-code')
  const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0')
  await dialog.getByLabel('Código del correo').fill(wrong)
  await confirm.click()
  await expect(dialog.getByRole('alert')).toContainText('El código no es correcto o ya caducó.')

  await leaveTraces(page)
  await dialog.getByLabel('Código del correo').fill(code)
  await confirm.click()
  await expect(page).toHaveURL(/\/$/)
  expect(await tracesLeft(page)).toEqual([])

  // Sin sesión: la cookie ya no vale y /api/me no reconoce a nadie.
  const me = await page.request.get('/api/me')
  expect(await me.json()).toEqual({ signedIn: false })
  const retry = await newClient(playwright)
  expect((await signIn(retry, email, password)).status()).toBe(401)
  await retry.dispose()
})

test('eliminar la cuenta se lleva su anuncio con la conversación abierta, y lo dice antes', async ({
  browser,
  playwright,
}) => {
  const character = (name: string) => ({ name, server: 'Dakal', gender: 'f', breedId: 4 })
  const author = await signedInBrowser(playwright, browser, { character: character('Kiwi') })
  await grantPremium(author.email)
  const guest = await signedInBrowser(playwright, browser, { character: character('Lin') })
  const [asAuthor, asGuest] = await Promise.all(
    [author, guest].map(({ cookie }) => newClient(playwright, { cookie })),
  )
  const posted = await asAuthor!.post('/api/tablero', {
    data: { kind: 'quest', ref: '1976', level: 200, needed: 2, body: 'Esta noche.' },
  })
  expect(posted.status()).toBe(201)
  const { id } = (await posted.json()) as { id: string }
  const said = await asGuest!.post(`/api/tablero/${id}/mensajes`, {
    data: { body: 'Me apunto.', level: 190 },
  })
  expect(said.status()).toBe(201)
  await guest.page.goto(`/tablero?ver=mios&anuncio=${id}`)
  await expect(guest.page.locator('.tb-msgs')).toContainText('Me apunto.')

  await author.page.goto(privacidadUrl)
  await expect(author.page.getByRole('region', { name: 'Tus datos' })).toContainText(
    'lo que escribiste en el tablero',
  )
  const dialog = await openDeleteDialog(author.page)
  await expect(dialog).toContainText('tus anuncios y mensajes del tablero')
  await dialog.getByLabel(`Escribe ${author.email} para confirmar`).fill(author.email)
  await dialog.getByRole('button', { name: 'Enviarme el código' }).click()
  await dialog.getByLabel('Código del correo').fill(await codeFor(author.email, 'delete-code'))
  await dialog.getByRole('button', { name: 'Eliminar para siempre' }).click()
  await expect(author.page).toHaveURL(/\/$/)

  // Para quien respondió no queda nada, ni por la dirección que ya tenía abierta.
  expect((await asGuest!.get(`/api/tablero/${id}`)).status()).toBe(404)
  await guest.page.reload()
  await expect(guest.page.getByRole('heading', { name: 'Tablero' })).toBeVisible()
  await expect(guest.page.locator('.tb-msgs')).toHaveCount(0)
  await expect(guest.page.locator('main')).not.toContainText('Me apunto.')
  await Promise.all([asAuthor!, asGuest!].map((client) => client.dispose()))
  await author.context.close()
  await guest.context.close()
})

test('«Cerrar sesión en todos» cierra la sesión y vuelve al inicio', async ({
  context,
  page,
  playwright,
}) => {
  await signedInMember(playwright, context)
  await page.goto(privacidadUrl)
  await page.getByRole('button', { name: 'Cerrar sesión en todos' }).click()
  const dialog = page.getByRole('dialog', { name: '¿Cerrar sesión en todos los dispositivos?' })
  await expect(dialog).toBeVisible()
  await leaveTraces(page)
  await dialog.getByRole('button', { name: 'Cerrar todas las sesiones' }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await tracesLeft(page)).toEqual([])
  const me = await page.request.get('/api/me')
  expect(await me.json()).toEqual({ signedIn: false })
})
