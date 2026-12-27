import { expect, test, type Page } from '@playwright/test'

import { membersStrings } from '../../src/components/members/members-strings.ts'
import { signedInMember } from './fixtures/cuentas-perfil'

// Las pantallas de miembros no se indexan (SA-21): robots.txt las deja rastrear, así que el
// noindex tiene que llegar en cada una, también al final de una redirección y en una dirección
// que no existe. Y cada pestaña de /cuenta se titula con su nombre (SA-19).

const ENTRAR = [
  '/entrar',
  '/entrar/registro',
  '/entrar/restablecer',
  '/entrar/revisa-tu-correo',
  '/entrar/nueva-clave',
]
const TABS = membersStrings.tabs

async function expectNoindex(page: Page, path: string) {
  const robots = page.locator('meta[name="robots"]')
  expect(await robots.count(), path).toBeGreaterThan(0)
  for (const content of await robots.evaluateAll((all) =>
    all.map((meta) => meta.getAttribute('content')),
  )) {
    expect(content, path).toContain('noindex')
  }
}

test('sin sesión, cada pantalla de /entrar y cada dirección de /cuenta responde con noindex', async ({
  page,
}) => {
  for (const path of ENTRAR) {
    expect((await page.goto(path))?.status(), path).toBe(200)
    await expectNoindex(page, path)
  }
  for (const path of [...TABS.map((tab) => tab.href), '/cuenta/bienvenida', '/cuenta/importar']) {
    await page.goto(path)
    await expect(page, path).toHaveURL(/\/entrar\?next=/)
    await expectNoindex(page, path)
  }
  for (const path of ['/entrar/no-existe', '/cuenta/no-existe']) {
    expect((await page.goto(path))?.status(), path).toBe(404)
    await expectNoindex(page, path)
  }
})

test('con sesión, cada pestaña lleva su título y noindex, también al cambiar sin recargar', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  for (const { href, label } of TABS) {
    await page.goto(href)
    await expect(page).toHaveTitle(`${label} · Tu cuenta`)
    await expectNoindex(page, href)
  }
  await page.goto('/cuenta/bienvenida')
  await expectNoindex(page, '/cuenta/bienvenida')

  await page.goto('/cuenta')
  await page
    .getByRole('navigation', { name: membersStrings.tabsLabel })
    .getByRole('link', { name: 'Personajes' })
    .click()
  await expect(page).toHaveTitle('Personajes · Tu cuenta')
  await context.close()
})
