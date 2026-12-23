import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// El progreso del navegador con la sesión abierta: lo que lo cambia desde fuera (apartarlo al
// entrar) llega a la página abierta, que nunca vuelve a guardar lo que tenía en memoria (SA-44).

const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
/** «Seis pies bajo tierra», en el paso 1 del Nebuloso. */
const QUEST_ID = '1976'

const quest = (page: Page) =>
  page
    .locator('article#paso-1 .ck-q', {
      has: page.locator('.ck-q__t', { hasText: seedGuide.title }),
    })
    .locator('[data-q-hit]')
const stored = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? 'null'), key)

test('lo apartado al entrar no vuelve con la siguiente marca de una checklist que ya estaba abierta (9262c3a9)', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  // La cuenta ya contestó la oferta de importar en otro aparato: aquí se aparta sin preguntar.
  const client = await newClient(playwright, { cookie })
  expect((await client.post('/api/progress/import-offer')).ok()).toBe(true)
  await context.addInitScript((id) => {
    if (localStorage.getItem('ta-web:progress-sync')) return
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({ v: 1, quests: { [id]: { o: 'done', at: 1_700_000_000_000 } } }),
    )
  }, QUEST_ID)
  // La sesión contesta cuando la checklist ya leyó y pintó lo de este navegador.
  let release = () => {}
  const painted = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/me', async (route) => {
    await painted
    await route.continue()
  })

  await page.goto(CHECKLIST)
  await expect(quest(page)).toHaveAttribute('aria-pressed', 'true')
  release()
  await expect.poll(async () => (await stored(page, 'ta-web:progress-guest'))?.quests).toBeTruthy()
  await expect(quest(page)).toHaveAttribute('aria-pressed', 'false')

  // Otra marca, de algo distinto: solo ella se guarda y solo ella llega a la cuenta.
  await page.getByRole('tab', { name: /Prerrequisitos/ }).click()
  await page.locator('[data-pre-check]').first().check()
  const saved = await stored(page, 'ta-web:progress')
  expect(Object.keys(saved.quests)).toEqual([])
  expect(Object.keys(saved.prereqs)).toHaveLength(1)
  const kinds = async () => {
    const body = (await (await client.get('/api/progress')).json()) as {
      entries: { kind: string }[]
    }
    return body.entries.map((entry) => entry.kind)
  }
  await expect.poll(kinds, { timeout: 15_000 }).toEqual(['prereq'])
  // Lo apartado sigue guardado en este navegador.
  expect(Object.keys((await stored(page, 'ta-web:progress-guest')).quests)).toEqual([QUEST_ID])
  await client.dispose()
  await context.close()
})
