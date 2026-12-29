import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { questJournal } from './fixtures/captura-dofus'
import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { scripts } from './fixtures/peso'
import { lintLayout } from './layout-lint'
import { seedGuide, sharedDungeonGuide } from './seed/guides'

// «Importar desde Dofus» (/cuenta/importar): con Premium, una captura de las misiones terminadas se
// lee en el navegador y las marca en el personaje elegido. Sin Premium, el candado y nada más.

const IMPORT = '/cuenta/importar'
const ROWS = [
  { name: seedGuide.title, level: seedGuide.level },
  { name: sharedDungeonGuide.title, level: sharedDungeonGuide.level },
]
/** Las dos de la captura y «Esto hace aguas», que hacía falta para la primera. */
const DONE = ['1975', '1976', String(sharedDungeonGuide.dofusId)]

const files = (page: Page) => page.locator('.imp input[type=file]')
const captures = (page: Page) => page.getByRole('region', { name: 'Tus capturas' })

async function scan(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  )
  return new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
}

test('con Premium, las misiones de la captura quedan hechas en el personaje elegido y en ningún otro', async ({
  playwright,
  browser,
}) => {
  test.slow()
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const client = await newClient(playwright, { cookie })
  const other = { name: 'Aria', server: 'Salar', gender: 'f', breedId: 21 }
  expect((await client.post('/api/personajes', { data: other })).status()).toBe(201)
  const { profiles } = (await (await client.get('/api/me')).json()) as {
    profiles: { id: string; name: string }[]
  }
  const idOf = (name: string) => profiles.find((profile) => profile.name === name)!.id
  const questsOf = async (name: string) => {
    const response = await client.get(`/api/progress?profile=${idOf(name)}`)
    const { entries } = (await response.json()) as { entries: { kind: string; key: string }[] }
    return entries.filter(({ kind }) => kind === 'quest').map(({ key }) => key)
  }
  // Ninguna imagen sale del navegador.
  const sent: string[] = []
  page.on('request', (request) => {
    if (request.method() !== 'GET') sent.push(`${request.url()} ${request.postData() ?? ''}`)
  })

  await page.goto(`${IMPORT}?personaje=${idOf('Aria')}&next=/guardadas`)
  await expect(page.getByRole('radio', { name: /Aria/ })).toBeChecked()
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect([width, await lintLayout(page, 'main')]).toEqual([width, []])
  }
  expect((await scan(page)).violations).toEqual([])

  await files(page).setInputFiles([
    await questJournal(browser, { rows: ROWS }),
    await questJournal(browser, { rows: [{ name: 'Otra', level: 10 }], tab: 'En proceso' }),
  ])
  const submit = page.getByRole('button', { name: 'Importar 3 misiones' })
  await expect(submit).toBeEnabled({ timeout: 45_000 })
  await expect(captures(page)).toContainText('2 misiones leídas')
  await expect(page.getByText('2 leídas, 1 anterior a otras.')).toBeVisible()
  await expect(captures(page)).toContainText('Son misiones en proceso')
  await expect(page.getByText('En «Aria». Podrás deshacerlo.')).toBeVisible()
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect([width, await lintLayout(page, 'main')]).toEqual([width, []])
  }
  expect((await scan(page)).violations).toEqual([])

  // Todas las misiones, por grupos: cada uno se abre y se desmarca la que no se hizo.
  await page
    .getByRole('button', { name: /3 misiones$/ })
    .first()
    .click()
  const zone = page.getByRole('dialog')
  const quest = zone.getByRole('checkbox', { name: new RegExp(seedGuide.title) })
  await quest.uncheck()
  // Se lleva con ella la que solo hacía falta para llegar a ella.
  await expect(page.locator('.imp-bar button')).toHaveText('Importar 1 misión')
  await quest.check()
  expect((await scan(page)).violations).toEqual([])
  await page.keyboard.press('Escape')

  await submit.click()
  const done = page.getByRole('heading', { name: '3 misiones marcadas' })
  await expect(done).toBeFocused()
  expect((await questsOf('Aria')).sort()).toEqual(DONE)
  expect(await questsOf('Lin')).toEqual([])
  expect(sent.filter((request) => /image|PNG|base64/i.test(request))).toEqual([])

  await page.getByRole('main').getByRole('link', { name: 'Continuar' }).click()
  await expect(page).toHaveURL(/\/guardadas$/)

  // Se deshace como cualquier importación.
  await page.goto('/cuenta/personaje')
  const imports = page.getByRole('region', { name: 'Importaciones' })
  await expect(imports.getByRole('listitem')).toContainText('En «Aria»')
  await imports.getByRole('button', { name: 'Deshacer la importación' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Deshacer', exact: true }).click()
  await expect(imports).toContainText('Importación deshecha.')
  await client.dispose()
  await context.close()
})

test('con Premium, después del primer personaje se ofrece importar; «Más tarde» sigue, y la entrada queda en Personajes', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser, { character: null })
  await grantPremium(email)
  await page.goto('/cuenta/bienvenida?next=/guardadas')
  await page.getByLabel('Nombre del personaje').fill('Aria')
  await page.getByLabel('Servidor').selectOption('Salar')
  await page.getByRole('main').getByText('Belíade', { exact: true }).click()
  await page.getByRole('button', { name: 'Crear personaje' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Ya tienes misiones hechas?')
  await expect(page.getByRole('main')).toContainText('las marcamos en «Aria»')
  expect((await scan(page)).violations).toEqual([])
  const offer = page.url()

  await page.getByRole('link', { name: 'Más tarde' }).click()
  await expect(page).toHaveURL(/\/guardadas$/)

  await page.goto(offer)
  await page.getByRole('main').getByRole('link', { name: 'Importar desde Dofus' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Importar desde Dofus')
  await expect(page.locator('.imp-who')).toContainText('Aria')
  await expect(page.getByRole('link', { name: 'Más tarde' })).toHaveAttribute('href', '/guardadas')

  await page.goto('/cuenta/personaje')
  await page.getByRole('main').getByRole('link', { name: 'Importar desde Dofus' }).click()
  await expect(page).toHaveURL(/\/cuenta\/importar$/)
  await context.close()
})

test('sin Premium sale el candado, y ni el catálogo ni el lector viajan', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  await page.goto(IMPORT, { waitUntil: 'networkidle' })
  await expect(page.getByText('Importar tu progreso desde Dofus es de Premium.')).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Ver Premium' })).toBeVisible()
  await expect(files(page)).toHaveCount(0)
  // El mapa, dormido: nada que soltar en él.
  await expect(page.getByRole('main').locator('canvas')).toBeVisible()
  await expect(page.getByText('Arrastra aquí tus capturas')).toHaveCount(0)
  // «Aquí huele a gas» está en el catálogo y en ningún otro sitio de la página.
  expect(await page.content()).not.toContain(sharedDungeonGuide.title)
  expect((await scripts(page)).filter(({ name }) => name.includes('/lector/'))).toEqual([])
  expect((await scan(page)).violations).toEqual([])

  // Ni la oferta de la bienvenida: con su dirección, sigue a su destino.
  const { profiles } = await (await context.request.get('/api/me')).json()
  await page.goto(`/cuenta/bienvenida?importar=${profiles[0].id}&next=/guardadas`)
  await expect(page).toHaveURL(/\/guardadas$/)
  await page.goto('/cuenta/personaje')
  await expect(page.getByText('Importar tus misiones desde Dofus es de Premium.')).toBeVisible()
  await context.close()
})

test('sin personaje, primero se crea', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser, { character: null })
  await page.goto(IMPORT)
  await expect(page).toHaveURL(/\/cuenta\/bienvenida\?next=%2Fcuenta%2Fimportar$/)
  await context.close()
})

test('sin sesión, al entrar se vuelve con el personaje y el destino que se traían', async ({
  page,
}) => {
  for (const href of [
    `${IMPORT}?personaje=p1&next=%2Fguardadas`,
    '/cuenta/bienvenida?importar=p1&next=%2Fguardadas',
  ]) {
    await page.goto(href)
    await expect(page).toHaveURL(/\/entrar\?next=/)
    expect(new URL(page.url()).searchParams.get('next')).toBe(href)
  }
})
