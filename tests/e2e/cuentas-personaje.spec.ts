import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { ORIGIN, newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { addWithoutServer, fillCharacters, grantPremium } from './fixtures/cuentas-premium'

// El personaje (PROG-9, S1-S5): uno por miembro, con nombre, servidor, sexo y clase, que se
// edita en /cuenta/personaje con un solo formulario y se crea la primera vez en
// /cuenta/bienvenida. Contra el servidor de producción con las cuentas encendidas.

const main = (page: Page) => page.getByRole('main')

/** Axe mide el color con la opacidad del momento: se espera a que acaben las animaciones. */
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

test.describe('/cuenta/personaje', () => {
  test('muestra al personaje, su nombre, su clase y su servidor; un solo «Editar personaje» guarda todo', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')

    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin' })).toBeVisible()
    await expect(page.locator('.mb-char__server')).toHaveText('Tal Kasha')
    await expect(page.locator('.mb-char__breed')).toHaveText('Sram')
    await expect(page.locator('.mb-char__view .mb-char__figure img')).toHaveAttribute(
      'src',
      '/img/game/cuerpos/sram-mujer.avif',
    )
    await expect(page.getByRole('button', { name: 'Cambiar nombre' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Cambiar avatar' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Editar personaje' }).click()
    const name = page.getByLabel('Nombre del personaje')
    await expect(name).toBeFocused()
    await name.fill('  Lin la Ocra ')
    await page.getByLabel('Servidor').selectOption('Dakal')
    await page.getByTitle('Hombre').click()
    await main(page).getByText('Ocra', { exact: true }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin la Ocra' })).toBeVisible()
    await expect(
      main(page).getByRole('status').filter({ hasText: 'Personaje guardado.' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Editar personaje' })).toBeFocused()
    // La tarjeta de la cuenta se pone al día sin recargar.
    await expect(page.locator('.mb-id img')).toHaveAttribute(
      'src',
      '/img/game/cabezas/ocra-hombre.webp',
    )

    await page.reload()
    await expect(page.locator('.mb-char__server')).toHaveText('Dakal')
    await expect(page.locator('.mb-char__breed')).toHaveText('Ocra')
    await expect(page.locator('.mb-char__view .mb-char__figure img')).toHaveAttribute(
      'src',
      '/img/game/cuerpos/ocra-hombre.avif',
    )

    const client = await newClient(playwright, { cookie })
    const me = await (await client.get('/api/me')).json()
    expect(me.profiles).toEqual([
      expect.objectContaining({ name: 'Lin la Ocra', server: 'Dakal', gender: 'm', breedId: 9 }),
    ])
    // La imagen de la cuenta es la cabeza del personaje mientras no suba otra (S6).
    expect(me.avatar).toBe('/img/game/cabezas/ocra-hombre.webp')
    await client.dispose()
    await context.close()
  })

  test('un nombre vacío se rechaza, avisa y conserva el formulario', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await page.getByLabel('Nombre del personaje').fill('   ')
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(main(page).getByRole('alert')).toContainText('entre 1 y 40')
    await expect(page.getByLabel('Nombre del personaje')).toHaveAttribute('aria-invalid', 'true')
    await page.reload()
    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin' })).toBeVisible()
    await context.close()
  })

  test('un rechazo del servidor lleva el foco a su campo', async ({ playwright, browser }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.route('**/api/personajes/*', (route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({ status: 400, json: { error: 'invalid_server' } })
        : route.continue(),
    )
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(main(page).getByRole('alert')).toBeVisible()
    await expect(page.getByLabel('Servidor')).toBeFocused()
    await context.close()
  })

  test('el servidor rechaza un segundo personaje con profile_limit', async ({
    playwright,
    browser,
  }) => {
    const { context, cookie } = await signedInBrowser(playwright, browser)
    const client = await newClient(playwright, { cookie })
    const response = await client.post('/api/personajes', { data: { name: 'Otro' } })
    expect(response.status()).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_limit' })
    await client.dispose()
    await context.close()
  })

  test('Premium crea el personaje 99 y ahí el aviso toma el sitio del botón (SA-10)', async ({
    playwright,
    browser,
  }) => {
    const { context, page, email } = await signedInBrowser(playwright, browser)
    await grantPremium(email)
    await fillCharacters(email, 98)
    await page.goto('/cuenta/personaje')

    await page.getByRole('button', { name: 'Crear otro personaje' }).click()
    const card = page.getByRole('region', { name: 'Crear otro personaje' })
    await card.getByLabel('Nombre del personaje').fill('La última')
    await card.getByLabel('Servidor').selectOption('Dakal')
    await card.getByText('Ocra', { exact: true }).click()
    await card.getByRole('button', { name: 'Crear personaje' }).click()

    const full = page.locator('.mb-lock--slot')
    await expect(full).toHaveText('Llegaste al máximo de 99 personajes.')
    await expect(full).toBeFocused()
    await expect(page.getByRole('button', { name: 'Crear otro personaje' })).toHaveCount(0)

    await page.reload()
    await expect(page.locator('.mb-chars > li')).toHaveCount(99)
    await expect(full).toBeVisible()
    // Con la página a medias, la cabecera fija taparía parte de un botón y axe lo contaría.
    await page.evaluate(() => window.scrollTo(0, 0))
    expect((await scan(page)).violations).toEqual([])
    await context.close()
  })

  test('con personajes en varios servidores van por grupos, y cambiar el servidor los mueve', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie, email } = await signedInBrowser(playwright, browser)
    await grantPremium(email)
    const client = await newClient(playwright, { cookie })
    for (const [name, server] of [
      ['Mula', 'Dakal'],
      ['Tofu', 'Tal Kasha'],
      ['Kiwi', 'Brial'],
    ]) {
      const made = await client.post('/api/personajes', {
        data: { name, server, gender: 'm', breedId: 9 },
      })
      expect(made.status()).toBe(201)
    }
    await client.dispose()

    /** Los títulos y los nombres, en el orden de la lista. */
    const outline = () => page.locator('.mb-chars').locator('h3, h4').allTextContents()
    await page.goto('/cuenta/personaje')
    await expect
      .poll(outline)
      .toEqual(['Tal Kasha', 'Lin', 'Tofu', 'Brial', 'Kiwi', 'Dakal', 'Mula'])
    expect((await scan(page)).violations).toEqual([])

    const tofu = page.getByRole('region', { name: 'Tofu' })
    await tofu.getByRole('button', { name: 'Editar personaje' }).click()
    await tofu.getByLabel('Servidor').selectOption('Dakal')
    await tofu.getByRole('button', { name: 'Guardar' }).click()

    const moved = ['Tal Kasha', 'Lin', 'Brial', 'Kiwi', 'Dakal', 'Mula', 'Tofu']
    await expect.poll(outline).toEqual(moved)
    await expect(tofu.getByRole('status')).toHaveText('Personaje guardado.')
    const pencil = tofu.getByRole('button', { name: 'Editar personaje' })
    await expect(pencil).toBeFocused()
    await expect(pencil).toBeInViewport()

    await page.reload()
    await expect.poll(outline).toEqual(moved)
    await context.close()
  })

  test('uno antiguo sin servidor va el primero, lo pide y al guardarlo pasa a su grupo', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie, email } = await signedInBrowser(playwright, browser)
    await grantPremium(email)
    const client = await newClient(playwright, { cookie })
    const made = await client.post('/api/personajes', {
      data: { name: 'Mula', server: 'Dakal', gender: 'm', breedId: 9 },
    })
    expect(made.status()).toBe(201)
    await client.dispose()
    await addWithoutServer(email, 'Viejo')

    await page.goto('/cuenta/personaje')
    const headings = page.locator('.mb-chars').locator('h3, h4')
    await expect(headings).toHaveText(['Viejo', 'Tal Kasha', 'Lin', 'Dakal', 'Mula'])
    const old = page.getByRole('region', { name: 'Viejo' })
    const ask = old.locator('.mb-char__view').getByText('Escoge el servidor de tu personaje.')
    await expect(ask).toBeVisible()
    expect((await scan(page)).violations).toEqual([])

    await old.getByRole('button', { name: 'Editar personaje' }).click()
    await old.getByLabel('Servidor').selectOption('Dakal')
    await old.getByRole('button', { name: 'Guardar' }).click()

    await expect(headings).toHaveText(['Tal Kasha', 'Lin', 'Dakal', 'Mula', 'Viejo'])
    await expect(ask).toHaveCount(0)
    await expect(old.getByRole('status')).toHaveText('Personaje guardado.')
    await expect(old.getByRole('button', { name: 'Editar personaje' })).toBeFocused()
    await context.close()
  })

  test('la pantalla pasa axe (WCAG 2.2 AA), leyendo y editando', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.goto('/cuenta/personaje')
    await expect(main(page).getByRole('heading', { level: 3, name: 'Lin' })).toBeVisible()
    expect((await scan(page)).violations).toEqual([])
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await expect(page.getByLabel('Nombre del personaje')).toBeVisible()
    expect((await scan(page)).violations).toEqual([])
    await context.close()
  })

  test('el diálogo del primer inicio de sesión importa al personaje elegido (UX-02)', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie, email } = await signedInBrowser(playwright, browser)
    await grantPremium(email)
    const client = await newClient(playwright, { cookie })
    const second = await client.post('/api/personajes', {
      data: { name: 'Ana Lucía de los Montes Azules', server: 'Dakal', gender: 'f', breedId: 9 },
    })
    expect(second.status()).toBe(201)
    const { profile } = (await second.json()) as { profile: { id: string } }
    // Progreso de antes de entrar en este navegador.
    await context.addInitScript(() => {
      if (!window.localStorage.getItem('ta-web:progress-sync'))
        window.localStorage.setItem(
          'ta-web:progress',
          JSON.stringify({ v: 1, quests: { '1203': { o: 'done', at: 1_700_000_000_000 } } }),
        )
    })

    await page.goto('/guias-dofus')
    const dialog = page.getByRole('dialog', { name: 'Traer tu progreso de este navegador' })
    const targets = dialog.getByRole('radiogroup', { name: '¿En qué personaje lo guardamos?' })
    await expect(targets.getByRole('radio', { name: 'Lin' })).toBeChecked()
    await expect(dialog).toContainText('Puedes deshacerlo durante 30 días en Cuenta › Personaje.')
    await targets.locator('label', { hasText: 'Ana Lucía de los Montes Azules' }).click()
    await dialog.getByRole('button', { name: 'Importar lo seleccionado' }).click()
    // El título del diálogo (su nombre) cambia con cada paso.
    const done = page.getByRole('dialog', { name: 'Listo, tu progreso está en tu cuenta' })
    await done.getByRole('button', { name: 'Seguir' }).click()

    const listed = (await (await client.get('/api/progress/imports')).json()) as {
      imports: { profile: { id: string } }[]
    }
    expect(listed.imports).toEqual([
      expect.objectContaining({ profile: expect.objectContaining({ id: profile.id }) }),
    ])
    const rows = (await (await client.get(`/api/progress?profile=${profile.id}`)).json()) as {
      entries: { key: string }[]
    }
    expect(rows.entries.map((entry) => entry.key)).toEqual(['1203'])

    await page.goto('/cuenta/personaje')
    await expect(
      page
        .getByRole('region', { name: 'Importaciones' })
        .getByText('En «Ana Lucía de los Montes Azules»'),
    ).toBeVisible()
    await client.dispose()
    await context.close()
  })

  test('una importación sale en «Importaciones» y se deshace tras confirmar (UX-02)', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie } = await signedInBrowser(playwright, browser)
    const client = await newClient(playwright, { cookie })
    const begun = await client.post('/api/progress/imports', { data: {} })
    expect(begun.status()).toBe(201)
    const { id } = (await begun.json()) as { id: string }
    const entry = { kind: 'quest', key: '1203', at: Date.now() - 60_000, value: { o: 'done' } }
    expect(
      (await client.post('/api/progress', { data: { import: id, entries: [entry] } })).ok(),
    ).toBe(true)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/cuenta/personaje')
    const section = page.getByRole('region', { name: 'Importaciones' })
    await expect(section.getByText('En «Lin»')).toBeVisible()
    await expect(section.getByText(/^Importado el /)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    expect((await scan(page)).violations).toEqual([])

    await section.getByRole('button', { name: 'Deshacer la importación' }).click()
    const dialog = page.getByRole('dialog', { name: '¿Deshacer esta importación?' })
    await expect(dialog).toContainText('Las marcas que trajo vuelven a como estaban en «Lin».')
    await dialog.getByRole('button', { name: 'Deshacer', exact: true }).click()
    await expect(section.getByRole('status')).toHaveText('Importación deshecha.')
    await expect(section.getByText(/^Deshecha el /)).toBeVisible()
    await expect(section.getByRole('button', { name: 'Deshacer la importación' })).toHaveCount(0)

    const listed = (await (await client.get('/api/progress/imports')).json()) as {
      imports: { id: string; undoneAt: string | null }[]
    }
    expect(listed.imports).toEqual([expect.objectContaining({ id, undoneAt: expect.any(String) })])
    await client.dispose()
    await context.close()
  })

  test('el formulario cabe en un teléfono sin desbordar y Cancelar no guarda', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/cuenta/personaje')
    await page.getByRole('button', { name: 'Editar personaje' }).click()
    await main(page).getByText('Feca', { exact: true }).click()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    // Ningún nombre de clase se parte en dos líneas, con la fuente ya cargada.
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const lines = await page
      .locator('.mb-breed span')
      .evaluateAll((names) =>
        names.map((el) =>
          Math.round(
            el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
          ),
        ),
      )
    expect(lines.length).toBe(20)
    expect(lines.every((count) => count === 1)).toBe(true)
    await page.getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.getByLabel('Nombre del personaje')).toBeHidden()
    await page.reload()
    await expect(page.locator('.mb-char__breed')).toHaveText('Sram')
    await context.close()
  })
})

test.describe('/cuenta/bienvenida (S3)', () => {
  test('sin personaje lo crea con vista previa y sigue a next; luego ya no vuelve', async ({
    playwright,
    browser,
  }) => {
    const { context, page, cookie } = await signedInBrowser(playwright, browser, {
      character: null,
    })
    await page.goto('/cuenta/bienvenida?next=/cuenta/privacidad')
    await expect(page.getByRole('heading', { level: 1, name: 'Crea tu personaje' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: /Secciones/ })).toHaveCount(0)
    expect((await scan(page)).violations).toEqual([])

    // Sin servidor ni clase avisa antes de mandar nada.
    await page.getByLabel('Nombre del personaje').fill('Aria')
    await page.getByRole('button', { name: 'Crear personaje' }).click()
    await expect(main(page).getByRole('alert')).toHaveText('Escoge el servidor de tu personaje.')

    await page.getByLabel('Servidor').selectOption('Salar')
    await page.getByTitle('Mujer').click()
    await main(page).getByText('Belíade', { exact: true }).click()
    // La sala lo enseña en vivo: cae en ella y Torrente-Arcano lo saluda.
    const room = page.locator('.mb-hello__room')
    await expect(room).toContainText('¡Hola, Aria!')
    await expect(room.locator('.mb-hello__who img')).toHaveAttribute(
      'src',
      '/img/game/cuerpos/beliade-mujer.avif',
    )
    await page.getByRole('button', { name: 'Crear personaje' }).click()

    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta/privacidad')
    const client = await newClient(playwright, { cookie })
    const me = await (await client.get('/api/me')).json()
    expect(me.profiles).toEqual([
      expect.objectContaining({ name: 'Aria', server: 'Salar', gender: 'f', breedId: 21 }),
    ])
    await client.dispose()

    await page.goto('/cuenta/bienvenida?next=/cuenta/personaje')
    await expect.poll(() => new URL(page.url()).pathname).toBe('/cuenta/personaje')
    await context.close()
  })

  test('sin sesión manda a /entrar y vuelve a la bienvenida', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: ORIGIN })
    const page = await context.newPage()
    await page.goto('/cuenta/bienvenida?next=/guias')
    await expect(page).toHaveURL(/\/entrar\?next=%2Fcuenta%2Fbienvenida%3Fnext%3D%252Fguias$/)
    await context.close()
  })
})
