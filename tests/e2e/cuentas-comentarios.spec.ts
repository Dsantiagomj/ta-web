import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

import { DEFAULT_CHARACTER, signedInBrowser } from './fixtures/cuentas-personaje'
import { seedGuide } from './seed/guides'

// Los comentarios de las guías de misión (CMT-3, S20.3 a S20.6): una isla que se carga al
// acercarse a la sección, con la guía en ISR. Contra el servidor de producción con las cuentas
// encendidas (el de `cuentas`), sobre la guía de la semilla.

const GUIDE = `/${seedGuide.slug}`

const section = (page: Page) => page.locator('#comentarios')

/** Baja hasta la sección: la isla se carga al acercarse y trae los comentarios. */
async function open(page: Page, path = GUIDE) {
  await page.goto(path)
  await section(page).scrollIntoViewIfNeeded()
  await expect(section(page).getByRole('heading', { level: 2, name: 'Comentarios' })).toBeVisible()
  // La isla puede no haber llegado aún: que no diga «Cargando» no basta. Si la web no contesta por
  // el miembro, espera dos veces 3 s antes de leer los públicos.
  await expect(section(page).locator('.cmts-island')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
}

/** Axe mide el color con la opacidad del momento: se espera a que acaben las animaciones. */
async function scan(page: Page) {
  // Sondea en vez de esperar a `finished`, que se rechaza si una animación se cancela.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )
  // El botón fijo de Ko-fi tapa lo que pase por debajo según el scroll: su auditoría es
  // kofi.spec.ts, aquí taparía el «…» de otro comentario según cuántos haya.
  await page.addStyleTag({ content: '.kofi-fab { display: none !important; }' })
  return new AxeBuilder({ page })
    .include('#comentarios')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
}

const entryOf = (page: Page, text: string): Locator =>
  section(page).getByRole('listitem').filter({ hasText: text })

const menuOf = (item: Locator) => item.getByRole('button', { name: /Opciones del comentario/ })

/** Si el centro del elemento recibe el clic: falso cuando algo lo recorta o lo tapa. */
const hitsItself = (target: Locator) =>
  target.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return hit !== null && (hit === el || el.contains(hit))
  })

/** Un texto distinto en cada prueba: la guía y su base se reutilizan entre ejecuciones. */
const unique = (label: string) => `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

test.describe('comentarios en la guía', () => {
  test('sin sesión se lee todo y se ofrece entrar, sin formulario', async ({ page }) => {
    await open(page)
    await expect(section(page).getByText('Trucos, dudas y cambios del parche.')).toBeVisible()
    await expect(section(page).getByText('Entra para comentar.')).toBeVisible()
    await expect(section(page).getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      `/entrar?next=${encodeURIComponent(`${GUIDE}#comentarios`)}`,
    )
    await expect(section(page).getByRole('textbox')).toHaveCount(0)
    await expect(
      section(page).getByRole('button', { name: /Opciones del comentario/ }),
    ).toHaveCount(0)
  })

  test('un miembro publica, edita y borra su comentario', async ({ playwright, browser }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await open(page)

    const box = section(page).getByLabel('Tu comentario')
    await expect(section(page).getByText('Comentas como')).toContainText(DEFAULT_CHARACTER.name)
    await expect(box).toHaveAttribute('placeholder', '¿Algo que ayude a quien viene detrás?')
    const publish = section(page).getByRole('button', { name: 'Publicar' })
    await expect(publish).toBeDisabled()

    // El contador solo aparece pasado el 80 %.
    await box.fill('a'.repeat(800))
    await expect(section(page).getByText('caracteres', { exact: true })).toHaveCount(0)
    await box.fill('a'.repeat(900))
    await expect(section(page).getByText('100 caracteres')).toBeVisible()

    const text = unique('Llevad pan')
    await box.fill(`${text}\ncon dos líneas <b>y html</b>`)
    await publish.click()
    const mine = entryOf(page, text)
    await expect(mine).toBeVisible()
    await expect(box).toHaveValue('')
    await expect(mine).toContainText(`${DEFAULT_CHARACTER.name} (tú)`)
    // Texto plano: el HTML se ve tal cual y no hay enlaces.
    await expect(mine).toContainText('<b>y html</b>')
    await expect(mine.locator('b, a')).toHaveCount(0)
    await expect(mine.locator('time')).toHaveText('ahora')
    await expect(mine.locator('time')).toHaveAttribute('title', /\d{4}/)
    // Arriba del todo: lo más nuevo primero.
    await expect(
      section(page).getByRole('list', { name: 'Comentarios' }).locator('> li').first(),
    ).toContainText(text)

    // Editar.
    await menuOf(mine).click()
    await expect(page.getByRole('menuitem', { name: 'Editar' })).toBeFocused()
    // El menú se ve entero: ni su comentario lo recorta ni el de abajo lo tapa.
    for (const name of ['Editar', 'Borrar']) {
      await expect.poll(() => hitsItself(page.getByRole('menuitem', { name }))).toBe(true)
    }
    await page.getByRole('menuitem', { name: 'Editar' }).click()
    const edit = mine.getByLabel('Editar comentario')
    await expect(edit).toBeFocused()
    const edited = unique('Llevad pan y agua')
    await edit.fill(edited)
    // Al escribir, el texto de `mine` cambia y deja de encontrarlo: solo hay un «Guardar».
    await section(page).getByRole('button', { name: 'Guardar' }).click()
    const again = entryOf(page, edited)
    await expect(again).toContainText('Editado')
    await expect(menuOf(again)).toBeFocused()
    await menuOf(again).click()
    await expect(page.getByRole('menuitem', { name: 'Editar' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(menuOf(again)).toBeFocused()

    // Persiste tras recargar.
    await open(page)
    await expect(entryOf(page, edited)).toContainText('Editado')

    // Borrar, con confirmación.
    const saved = entryOf(page, edited)
    await menuOf(saved).click()
    await page.getByRole('menuitem', { name: 'Borrar' }).click()
    await expect(saved.getByText('¿Borrar tu comentario? No se puede deshacer.')).toBeVisible()
    await expect(saved.getByRole('button', { name: 'Cancelar' })).toBeFocused()
    await saved.getByRole('button', { name: 'Cancelar' }).click()
    await expect(saved).toBeVisible()
    await menuOf(saved).click()
    await page.getByRole('menuitem', { name: 'Borrar' }).click()
    await saved.getByRole('button', { name: 'Borrar', exact: true }).click()
    await expect(entryOf(page, edited)).toHaveCount(0)
    // El aviso es de la página, no de la sección (ui/toast.ts).
    await expect(page.getByRole('status').filter({ hasText: 'Comentario borrado.' })).toBeVisible()
    await context.close()
  })

  // SA-13: la CDN guarda el hilo público un minuto y no mira la cookie.
  test('sin personaje lo crea, vuelve a la guía y comenta con su nombre', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser, { character: null })
    await open(page)
    await expect(section(page).getByLabel('Tu comentario')).toHaveCount(0)
    await expect(section(page)).toContainText(
      'Crea tu personaje para comentar. Tus comentarios salen con su nombre, no con el de tu cuenta.',
    )
    expect((await scan(page)).violations).toEqual([])

    await section(page).getByRole('link', { name: 'Crear mi personaje' }).click()
    await page.getByLabel('Nombre del personaje').fill('Aria')
    await page.getByLabel('Servidor').selectOption('Salar')
    await page.getByTitle('Mujer').click()
    await page.getByText('Belíade', { exact: true }).click()
    await page.getByRole('button', { name: 'Crear personaje' }).click()

    await expect(page).toHaveURL(new RegExp(`${GUIDE}#comentarios$`))
    const text = unique('Con personaje')
    await section(page).getByLabel('Tu comentario').fill(text)
    await expect(section(page)).toContainText('Comentas como Aria')
    await section(page).getByRole('button', { name: 'Publicar' }).click()
    await expect(entryOf(page, text)).toContainText('Aria (tú)')
    await context.close()
  })

  test('el hilo público es el mismo con y sin sesión, y el del miembro nunca se guarda', async ({
    playwright,
    browser,
    request,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await open(page)
    const text = unique('Solo mío')
    await section(page).getByLabel('Tu comentario').fill(text)
    await section(page).getByRole('button', { name: 'Publicar' }).click()
    await expect(entryOf(page, text)).toBeVisible()
    const guide = await page.locator('[data-comments]').getAttribute('data-comments')

    const anonymous = await request.get(`/api/comentarios?guide=${guide}`)
    const withCookie = await context.request.get(`/api/comentarios?guide=${guide}`)
    for (const response of [anonymous, withCookie]) {
      expect(response.status()).toBe(200)
      expect(response.headers()['cache-control']).toBe('public, max-age=0, s-maxage=60')
      expect(response.headers()['set-cookie']).toBeUndefined()
      expect(response.headers().vary ?? '').not.toMatch(/cookie/i)
      const thread = await response.json()
      expect(thread.viewer).toEqual({ signedIn: false })
      expect(thread.comments.find((c: { body: string }) => c.body === text)).toMatchObject({
        mine: false,
        editable: false,
        reported: false,
      })
    }

    const mine = await context.request.get(`/api/comentarios/miembro?guide=${guide}`)
    expect(mine.headers()['cache-control']).toBe('private, no-store')
    const own = (await mine.json()).comments.find((c: { body: string }) => c.body === text)
    expect(own).toMatchObject({ mine: true })
    const denied = await request.get(`/api/comentarios/miembro?guide=${guide}`)
    expect(denied.status()).toBe(401)
    expect(denied.headers()['cache-control']).toBe('private, no-store')
    await context.close()
  })

  test('con una copia vieja en la CDN, el miembro ve lo suyo al recargar; sin sesión, la copia', async ({
    playwright,
    browser,
    page: visitor,
  }) => {
    // La copia de la CDN: el hilo vacío, de antes de publicar.
    const stale = { comments: [], next: null, viewer: { signedIn: false } }
    const asked = { member: 0, memberMe: 0, visitor: 0, visitorPrivate: 0, visitorMe: 0 }
    const { context, page } = await signedInBrowser(playwright, browser)
    await page.route(/\/api\/comentarios\?guide=/, (route) => {
      asked.member++
      return route.fulfill({ json: stale })
    })
    await visitor.route(/\/api\/comentarios\?guide=/, (route) => {
      asked.visitor++
      return route.fulfill({ json: stale })
    })
    visitor.on('request', (r) => {
      if (r.url().includes('/api/comentarios/miembro')) asked.visitorPrivate++
      if (r.url().endsWith('/api/me')) asked.visitorMe++
    })
    page.on('request', (r) => {
      if (r.url().endsWith('/api/me')) asked.memberMe++
    })

    await open(page)
    const text = unique('Recién publicado')
    await section(page).getByLabel('Tu comentario').fill(text)
    await section(page).getByRole('button', { name: 'Publicar' }).click()
    await expect(entryOf(page, text)).toBeVisible()
    asked.memberMe = 0
    await open(page)
    await expect(entryOf(page, text)).toContainText('(tú)')

    await open(visitor)
    await expect(section(visitor).getByText('Entra para comentar.')).toBeVisible()
    await expect(entryOf(visitor, text)).toHaveCount(0)
    // La sesión se pregunta una vez por página, y ninguna si nadie entró (SA-12, SA-38).
    expect(asked).toEqual({
      member: 0,
      memberMe: 1,
      visitor: 1,
      visitorPrivate: 0,
      visitorMe: 0,
    })
    await context.close()
  })

  test('si /api/me falla, el miembro lee el suyo y quien no ha entrado, el público', async ({
    playwright,
    browser,
    page: visitor,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    for (const reader of [page, visitor]) {
      await reader.route('**/api/me', (route) => route.fulfill({ status: 500 }))
    }
    await open(page)
    await expect(section(page).getByLabel('Tu comentario')).toBeVisible()
    await open(visitor)
    await expect(section(visitor).getByText('Entra para comentar.')).toBeVisible()
    await context.close()
  })

  test('si la web no contesta por el miembro, lee los comentarios y al reintentar, los suyos', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    const own = '**/api/comentarios/miembro?*'
    await page.route('**/api/me', () => {})
    await page.route(own, () => {})
    await open(page)
    await expect(section(page).getByText('No pudimos comprobar tu cuenta.')).toBeVisible({
      timeout: 15_000,
    })
    await expect(section(page).getByRole('list', { name: 'Comentarios' })).toBeAttached()
    // Ya entró: nada le invita a entrar.
    await expect(section(page).getByText('Entra para comentar.')).toHaveCount(0)
    await page.unroute(own)
    await section(page).getByRole('button', { name: 'Reintentar' }).click()
    await expect(section(page).getByLabel('Tu comentario')).toBeVisible({ timeout: 15_000 })
    await expect(section(page).getByRole('list', { name: 'Comentarios' })).toBeFocused()
    await context.close()
  })

  test('si fallan también los públicos, lo dice y deja reintentar', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    const all = /\/api\/comentarios(\/miembro)?\?/
    await page.route(all, (route) => route.fulfill({ status: 500 }))
    await open(page)
    await expect(section(page).getByText('No se pudieron cargar los comentarios.')).toBeVisible()
    await expect(section(page).getByText('No pudimos comprobar tu cuenta.')).toHaveCount(0)
    await page.unroute(all)
    await section(page).getByRole('button', { name: 'Reintentar' }).click()
    await expect(section(page).getByLabel('Tu comentario')).toBeVisible()
    await context.close()
  })

  test('cerrar la pestaña justo después de publicar no pierde el comentario', async ({
    playwright,
    browser,
    request,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    await open(page)
    const guide = await page.locator('[data-comments]').getAttribute('data-comments')
    const text = unique('Me voy ya')
    await section(page).getByLabel('Tu comentario').fill(text)
    await section(page).getByRole('button', { name: 'Publicar' }).click()
    await page.close()
    await expect
      .poll(async () => (await request.get(`/api/comentarios?guide=${guide}`)).text())
      .toContain(text)
    await context.close()
  })

  test('el menú abierto queda por encima del botón flotante de Ko-fi', async ({
    playwright,
    browser,
  }) => {
    // Revisión del CI de la 1.15: con el menú cerca del borde de abajo, el Ko-fi flotante
    // tapaba «Editar» y «Borrar» y no se podían pulsar.
    const { context, page } = await signedInBrowser(playwright, browser)
    await open(page)
    const text = unique('Encima del Ko-fi')
    await section(page).getByLabel('Tu comentario').fill(text)
    await section(page).getByRole('button', { name: 'Publicar' }).click()
    const mine = entryOf(page, text)
    await expect(mine).toBeVisible()
    // Con movimiento reducido, el menú también recibe el foco.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await menuOf(mine).click()
    await expect(page.getByRole('menuitem', { name: 'Editar' })).toBeFocused()
    await page.keyboard.press('Escape')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    // El flotante se desvanece cuando el pie llega a la pantalla (site.css, scroll-state). Bajo
    // los comentarios queda más o menos página según cuántos haya en la base, así que un hueco
    // antes del flotante lo mantiene pegado abajo mientras se mide.
    await expect(page.locator('.kofi-dock')).toHaveCount(1)
    await page.evaluate(() => {
      const room = document.createElement('div')
      room.style.height = '150vh'
      document.querySelector('.kofi-dock')!.before(room)
    })
    await mine.scrollIntoViewIfNeeded()
    const kofi = page.locator('.kofi-fab')
    await expect(kofi).toBeVisible()

    // Con el menú abierto, la página se mueve hasta dejar «Editar» sobre el flotante.
    await menuOf(mine).click()
    const edit = page.getByRole('menuitem', { name: 'Editar' })
    await expect(edit).toBeFocused()
    // El foco mueve la página con scroll suave: se espera a que pare antes de medir.
    await expect
      .poll(async () => {
        const before = await page.evaluate(() => scrollY)
        await page.waitForTimeout(100)
        return before === (await page.evaluate(() => scrollY))
      })
      .toBe(true)
    const fab = (await kofi.boundingBox())!
    const start = (await edit.boundingBox())!
    await page.evaluate(
      (dy) => window.scrollBy({ top: dy, behavior: 'instant' }),
      start.y + start.height / 2 - (fab.y + fab.height / 2),
    )
    await expect(edit).toBeFocused()
    const item = (await edit.boundingBox())!
    const under = (await kofi.boundingBox())!
    const overlaps =
      item.y < under.y + under.height &&
      item.y + item.height > under.y &&
      item.x < under.x + under.width &&
      item.x + item.width > under.x
    expect(overlaps, 'la prueba necesita el menú sobre el Ko-fi').toBe(true)
    await expect.poll(() => hitsItself(edit)).toBe(true)
    await context.close()
  })

  test('otro miembro reporta un comentario y queda «Ya lo reportaste»', async ({
    playwright,
    browser,
  }) => {
    const author = await signedInBrowser(playwright, browser, {
      character: { ...DEFAULT_CHARACTER, name: 'Aldana' },
    })
    await open(author.page)
    const text = unique('Esto es un anuncio')
    await author.page.getByLabel('Tu comentario').fill(text)
    await author.page.getByRole('button', { name: 'Publicar' }).click()
    await expect(entryOf(author.page, text)).toBeVisible()
    // El autor no puede reportarse: su menú no ofrece «Reportar».
    await menuOf(entryOf(author.page, text)).click()
    await expect(author.page.getByRole('menuitem', { name: 'Reportar' })).toHaveCount(0)
    await author.context.close()

    const reader = await signedInBrowser(playwright, browser, {
      character: { ...DEFAULT_CHARACTER, name: 'Brumosa' },
    })
    await open(reader.page)
    const item = entryOf(reader.page, text)
    await menuOf(item).click()
    await reader.page.getByRole('menuitem', { name: 'Reportar' }).click()

    const dialog = reader.page.getByRole('dialog', { name: 'Reportar comentario' })
    await expect(dialog).toBeVisible()
    // Centrado en la ventana: el preflight de Tailwind le quita el margin: auto al <dialog>.
    await expect
      .poll(async () => {
        const box = await dialog.boundingBox()
        const view = reader.page.viewportSize()
        if (!box || !view) return Number.POSITIVE_INFINITY
        return Math.abs(box.x + box.width / 2 - view.width / 2)
      })
      .toBeLessThan(2)
    await expect(dialog).toContainText(`De Aldana: «${text}»`)
    await expect(dialog).toContainText(
      'Torre lo verá en el panel. Quien lo escribió no sabe quién lo reportó.',
    )
    const send = dialog.getByRole('button', { name: 'Reportar' })
    await expect(send).toBeDisabled()
    for (const reason of ['Spam o publicidad', 'Insulta o acosa a alguien', 'Otra cosa']) {
      await expect(dialog.getByRole('radio', { name: reason })).toBeVisible()
    }
    expect((await scan(reader.page)).violations).toEqual([])

    await dialog.getByRole('radio', { name: 'Spam o publicidad' }).check()
    await send.click()
    await expect(dialog).toBeHidden()
    await expect(
      reader.page.getByRole('status').filter({ hasText: 'Gracias. Torre lo verá en el panel.' }),
    ).toBeVisible()
    await expect(menuOf(item)).toBeFocused()
    await menuOf(item).click()
    await expect(reader.page.getByRole('menuitem', { name: 'Ya lo reportaste' })).toBeDisabled()

    await reader.context.close()
  })

  test('axe no ve fallos en la sección, sin sesión ni con ella y con el menú abierto', async ({
    playwright,
    browser,
    page,
  }) => {
    await open(page)
    expect((await scan(page)).violations).toEqual([])

    const { context, page: member } = await signedInBrowser(playwright, browser)
    await open(member)
    const tip = unique('Un truco')
    await member.getByLabel('Tu comentario').fill(tip)
    await member.getByRole('button', { name: 'Publicar' }).click()
    await expect(entryOf(member, tip)).toBeVisible()
    await menuOf(entryOf(member, tip)).click()
    expect((await scan(member)).violations).toEqual([])
    await context.close()
  })
})
