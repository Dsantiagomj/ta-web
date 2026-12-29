import { expect, test, type Page } from '@playwright/test'
import pg from 'pg'

import { E2E_DATABASE_URL } from '../../src/lib/db/dev-database.ts'
import { ORIGIN } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { fillCharacters, grantPremium } from './fixtures/cuentas-premium'
import { formatDefects, lintLayout } from './layout-lint'

// La sala de /cuenta: quién sale en ella con ninguno, uno, ocho y noventa y nueve personajes, y que
// ni las cabezas ni los nombres se corten, tampoco el de cuarenta letras.

const LONG = 'Maximiliano el Conquistador de los Zaaps'
const WIDTHS = [2560, 1850, 1024, 768, 390]

const room = (page: Page) => page.getByRole('group', { name: 'Con quién juegas' })
const people = (page: Page) => room(page).getByRole('button')

/** Todos los personajes de la cuenta pasan a llamarse con cuarenta letras. */
async function giveLongNames(email: string) {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL?.trim() || E2E_DATABASE_URL,
  })
  await client.connect()
  try {
    await client.query(
      `update member_profile p set name = left($2, 37) || ' ' || n.at
       from (select id, row_number() over (partition by member_id order by id) as at
             from member_profile) n
       where n.id = p.id and p.member_id = (select id from member where email = $1)`,
      [email, LONG],
    )
  } finally {
    await client.end()
  }
}

/** Lo que se sale de la sala con cada nombre a la vista: la cabeza, el nombre o su contraste. */
async function cutNames(page: Page): Promise<string[]> {
  const cut: string[] = []
  for (const who of await people(page).all()) {
    await who.focus()
    await expect(who.locator('.mb-room__name')).toHaveCSS('opacity', '1')
    cut.push(
      ...(await who.evaluate((button) => {
        const frame = button.closest('.mb-room')!
        const area = frame.getBoundingClientRect()
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        const slant = parseFloat(getComputedStyle(frame).getPropertyValue('--slant')) * rem
        const label = button.querySelector('.mb-room__name')!
        const name = label.getBoundingClientRect()
        const head = button.querySelector('img')!.getBoundingClientRect()
        const edge = area.left + slant * (1 - (name.top - area.top) / area.height)
        const text = label.textContent
        return [
          name.top < area.top && `${text}: nombre por arriba`,
          name.right > area.right && `${text}: nombre por la derecha`,
          name.left < edge && `${text}: nombre por la izquierda`,
          head.top < area.top && `${text}: cabeza por arriba`,
          (head.left < area.left || head.right > area.right) && `${text}: cuerpo por un lado`,
        ].filter((defect) => defect !== false)
      })),
    )
  }
  return cut
}

/** Espera a que la cámara y las figuras lleguen a su sitio. */
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ).then(() => undefined),
  )

for (const total of [1, 8, 99])
  test(`con ${total} personajes, ninguna cabeza ni ningún nombre se corta`, async ({
    playwright,
    browser,
  }) => {
    test.slow()
    const { context, page, email } = await signedInBrowser(playwright, browser, {
      character: { name: LONG, server: 'Tal Kasha', gender: 'f', breedId: 4 },
    })
    if (total > 1) {
      await grantPremium(email)
      await fillCharacters(email, total)
      await giveLongNames(email)
    }
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/cuenta/personaje')
      await expect(people(page)).toHaveCount(Math.min(total, 8))
      await settled(page)
      expect(await cutNames(page), `a ${width}px`).toEqual([])
      const defects = await lintLayout(page, '.mb-account__top')
      expect(defects, `a ${width}px: ${formatDefects(defects)}`).toEqual([])
    }
    const more = page.getByRole('link', { name: 'y 91 más' })
    await expect(more).toHaveCount(total === 99 ? 1 : 0)
    await context.close()
  })

test('sin personajes la sala está vacía y lo dice', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser, { character: null })
  await page.goto('/cuenta/perfil')
  await expect(people(page)).toHaveCount(0)
  await expect(page.locator('.mb-id')).toContainText('Todavía sin personaje')
  await context.close()
})

test('pulsar a uno es jugar con él, y sale también en las demás pestañas', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await fillCharacters(email, 12)
  await page.goto('/cuenta')
  await expect(room(page).getByRole('button', { name: /^Jugar con Lin,/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('link', { name: 'y 4 más' })).toHaveAttribute(
    'href',
    '/cuenta/personaje',
  )

  // Quien cambia de personaje es el botón de la cuenta: se espera a que esté.
  await expect(page.getByRole('button', { name: /^Tu cuenta:/ })).toBeVisible()
  // El de más a la derecha: ninguno lo tapa.
  const asked = (await people(page).last().getAttribute('aria-label'))!
  const last = room(page).getByRole('button', { name: asked, exact: true })
  await last.click()
  await expect(last).toHaveAttribute('aria-pressed', 'true')
  const name = asked.replace(/^Jugar con |,.*$/g, '')
  await expect(page.locator('.mb-id')).toContainText(`Juegas con ${name} · Tal Kasha`)
  // El principal sigue en la sala, justo detrás de quien juega.
  await expect(people(page)).toHaveCount(8)
  await expect(people(page).nth(1)).toHaveAccessibleName(/^Jugar con Lin,/)

  // En las pestañas que no van del grupo está solo.
  await page.getByRole('link', { name: 'Privacidad', exact: true }).click()
  await expect(people(page)).toHaveCount(1)
  await expect(last).toBeVisible()
  await page.reload()
  await expect(people(page)).toHaveCount(1)
  await expect(last).toBeVisible()
  await context.close()
})

test('la sala es la del tema de la página, también al cambiarlo', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  // Sin la pista de Premium (ta-premium): la página pasa por Amakna antes de saber que lo es.
  await context.addCookies([{ name: 'ta-theme', value: 'bonta', url: ORIGIN }])
  await page.goto('/cuenta/perfil')
  const map = (theme: string) => page.locator(`.mb-room__map[src*="sala-${theme}-"]`)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'bonta')
  await expect(page.locator('.mb-room__map')).toHaveCount(1)
  await expect(map('bonta')).toHaveCSS('opacity', '1')

  await page.locator('.mb-theme').filter({ hasText: 'Brâkmar' }).click()
  await expect(page.locator('.mb-room__map')).toHaveCount(1)
  await expect(map('brakmar')).toHaveCSS('opacity', '1')
  await context.close()
})

/** Lo que se sale de la sala de la bienvenida: lo que dice Torrente-Arcano o una cabeza. */
const cutWelcome = (page: Page) =>
  page.locator('.mb-hello .mb-room').evaluate((frame) => {
    const area = frame.getBoundingClientRect()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const slant = parseFloat(getComputedStyle(frame).getPropertyValue('--slant')) * rem
    return [...frame.querySelectorAll('.mb-room__voice, .mb-hello__mage img, .mb-hello__who img')]
      .map((part) => ({ part, box: part.getBoundingClientRect() }))
      .filter(({ box }) => {
        const edge = area.left + slant * (1 - (box.top - area.top) / area.height)
        return box.top < area.top || box.left < edge || box.right > area.right
      })
      .map(({ part }) => part.className || part.getAttribute('src'))
  })

test('en la bienvenida, ni lo que dice Torrente-Arcano ni el personaje se cortan', async ({
  playwright,
  browser,
}) => {
  test.slow()
  const { context, page } = await signedInBrowser(playwright, browser, { character: null })
  for (const width of [2560, 1440, 1360, 1280, 1024, 1010, 768, 640, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/cuenta/bienvenida?next=/cuenta')
    await settled(page)
    expect(await cutWelcome(page), `vacía, a ${width}px`).toEqual([])
    // Osamodas es de las clases más anchas.
    await page.locator('.mb-breed', { hasText: 'Osamodas' }).click()
    await page.getByLabel('Nombre del personaje').fill(LONG)
    await expect(page.locator('.mb-hello__room')).toContainText(`¡Hola, ${LONG}!`)
    await settled(page)
    expect(await cutWelcome(page), `con nombre, a ${width}px`).toEqual([])
    const defects = await lintLayout(page, '.mb-hello')
    expect(defects, `a ${width}px: ${formatDefects(defects)}`).toEqual([])
  }
  await context.close()
})
