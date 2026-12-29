import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { type APIRequestContext, expect, test } from '@playwright/test'

import { pageContent } from './same-content'
import { indexChecklists } from './seed/checklists-index'
import { draftGuide, E2E_PANEL_USER_6, seedGuide, sharedDungeonGuide } from './seed/guides'
import { seedRedirect } from './seed/redirects'

// Las páginas públicas se guardan una vez (ISR) y la CDN las guarda: lo que no puede pasar es
// que un borrador entre en una página guardada, que cada dirección inventada deje una entrada, ni
// que lo publicado tarde en verse. Cuenta propia: cada inicio de sesión reescribe las sesiones de
// la cuenta.

// Las cookies de un miembro (src/lib/members/auth.ts y session-hint.ts), con y sin https.
const MEMBER_COOKIES =
  'ta-session=sesion.falsa; __Secure-ta-session=sesion.falsa; ta-member=1; ta-last-method=email'

async function login(request: APIRequestContext) {
  const response = await request.post('/api/users/login', { data: E2E_PANEL_USER_6 })
  expect(response.ok()).toBe(true)
}

test.describe('cabeceras de caché', () => {
  for (const path of [
    '/',
    `/${seedGuide.slug}`,
    '/checklists',
    '/metalogros',
    '/guias-dofus',
    '/novedades',
    '/juegos',
    '/juegos/mapa',
    '/almanax',
  ]) {
    test(`${path}: la segunda petición sale de la caché, para la CDN y sin cookies`, async ({
      request,
    }) => {
      await request.get(path)
      const response = await request.get(path)
      expect(response.status()).toBe(200)
      expect(response.headers()['x-nextjs-cache']).toBe('HIT')
      const cacheControl = response.headers()['cache-control']
      expect(cacheControl).toMatch(/s-maxage=\d+/)
      expect(cacheControl).not.toMatch(/private|no-store/)
      expect(response.headers().vary ?? '').not.toMatch(/cookie/i)
      expect(response.headers()['set-cookie']).toBeUndefined()
    })
  }

  // S11 (AUTH-10): una cookie de sesión de miembro no cambia nada. La cabecera pide /api/me con
  // fetch al cargar; el HTML guardado es el mismo para todos.
  // El indicio de sesión (`ta-member`, SA-12) lo lee solo el navegador.
  test('con las cookies de un miembro, la guía sigue saliendo de la caché', async ({ request }) => {
    const path = `/${seedGuide.slug}`
    const anonymous = await (await request.get(path)).text()
    const response = await request.get(path, { headers: { cookie: MEMBER_COOKIES } })
    expect(response.status()).toBe(200)
    expect(await response.text()).toBe(anonymous)
    expect(response.headers()['x-nextjs-cache']).toBe('HIT')
    expect(response.headers()['cache-control']).toMatch(/s-maxage=\d+/)
    expect(response.headers()['cache-control']).not.toMatch(/private|no-store/)
    expect(response.headers().vary ?? '').not.toMatch(/cookie/i)
    expect(response.headers()['set-cookie']).toBeUndefined()
  })

  test('/api/me nunca se guarda (apagada sin MEMBERS_ENABLED, responde 404)', async ({
    request,
  }) => {
    const response = await request.get('/api/me')
    expect(response.status()).toBe(404)
    expect(response.headers()['cache-control']).toBe('private, no-store')
    expect(response.headers()['x-nextjs-cache']).toBeUndefined()
  })

  test('apagadas las cuentas (OPS-3), todo responde 404 y la página no enseña ninguna entrada', async ({
    request,
  }) => {
    for (const path of ['/api/auth/get-session', '/api/progress']) {
      const response = await request.get(path)
      expect(response.status(), path).toBe(404)
      expect(response.headers()['cache-control'], path).toBe('private, no-store')
    }
    // Las pantallas de miembros también, aunque /planificador y las pestañas de /cuenta tengan
    // esqueleto de carga (loading.tsx): su 404 sale antes de empezar la respuesta (SA-08).
    for (const path of [
      '/cuenta',
      '/cuenta/perfil',
      '/cuenta/personaje',
      '/guardadas',
      '/planificador',
      '/tablero',
      '/intercambios',
    ]) {
      expect((await request.get(path)).status(), path).toBe(404)
    }
    const page = await request.get(`/${seedGuide.slug}`)
    expect(page.status()).toBe(200)
    const html = await page.text()
    expect(html).not.toContain('href="/entrar"')
    expect(html).not.toContain('acct-in')
  })

  test('la comprobación de vida no se guarda', async ({ request }) => {
    const response = await request.get('/api/health')
    expect(response.headers()['cache-control']).toMatch(/no-store|private/)
    expect(response.headers()['x-nextjs-cache']).toBeUndefined()
  })

  // Payload responde 404 a un POST que no conoce; una ruta propia, 405. Si volvieran a pasar por
  // la ruta comodín de Payload, darían 500 cuando el servidor arranca sin base.
  for (const path of ['/api/health', '/api/ready']) {
    test(`${path} la responde su propia ruta, no la de Payload`, async ({ request }) => {
      expect((await request.post(path)).status()).toBe(405)
    })
  }

  // Dinámicas en la web, guardadas en la CDN un rato (SA-14): iguales para todos, con o sin
  // las cookies de un miembro.
  for (const { path, value } of [
    { path: '/buscar?q=es', value: 'public, max-age=0, s-maxage=300' },
    { path: '/sitemap.xml', value: 'public, max-age=0, s-maxage=3600' },
    {
      path: '/api/search/guides',
      value: 'public, max-age=300, s-maxage=300, stale-while-revalidate=300',
    },
  ]) {
    test(`${path}: la CDN la guarda, igual con las cookies de un miembro`, async ({ request }) => {
      const anonymous = await request.get(path)
      const member = await request.get(path, { headers: { cookie: MEMBER_COOKIES } })
      for (const response of [anonymous, member]) {
        expect(response.status()).toBe(200)
        expect(response.headers()['cache-control']).toBe(value)
        expect(response.headers()['set-cookie']).toBeUndefined()
        expect(response.headers().vary ?? '').not.toMatch(/cookie/i)
      }
      const [forMember, forAnonymous] = [await member.text(), await anonymous.text()]
      if (path.startsWith('/buscar'))
        expect(pageContent(forMember)).toEqual(pageContent(forAnonymous))
      else expect(forMember).toBe(forAnonymous)
    })
  }
})

test.describe('el borrador no entra en una página guardada', () => {
  test('con sesión del panel, la dirección pública sigue sin enseñarlo', async ({ request }) => {
    await login(request)
    const paths = [`/${draftGuide.slug}`, `/${indexChecklists.draft.slug}`]
    for (const path of paths) {
      const variants: Record<string, string>[] = [
        {},
        { rsc: '1' },
        { cookie: '__prerender_bypass=falso; __next_preview_data=x' },
      ]
      for (const headers of variants) {
        const response = await request.get(path, { headers })
        // Una petición RSC cruda la redirige Next (?_rsc) antes de responder: lo que cuenta es que
        // ninguna lleve el borrador.
        if (!headers.rsc) expect(response.status(), `${path} ${JSON.stringify(headers)}`).toBe(404)
        expect(await response.text()).not.toContain(draftGuide.body)
      }
    }
    const published = await request.get(`/${seedGuide.slug}`, { headers: { rsc: '1' } })
    expect(await published.text()).not.toContain('Vista previa del borrador')
  })

  test('la vista previa sin sesión es un 404 que no se guarda', async ({ request }) => {
    const response = await request.get(`/vista-previa/${draftGuide.slug}`)
    expect(response.status()).toBe(404)
    expect(response.headers()['cache-control']).toMatch(/no-store/)
    expect(await response.text()).not.toContain(draftGuide.body)
  })
})

/** Donde Next escribiría las páginas guardadas y la caché de datos (docs/agents/nextjs.md). */
const STORED_ON_DISK = [
  join('.next', 'server', 'route-cache'),
  join('.next', 'cache', 'fetch-cache'),
]

function storedFiles(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? storedFiles(path) : [path]
    })
  } catch {
    return []
  }
}

test.describe('lo guardado vive en memoria', () => {
  test.skip(!!process.env.SMOKE_BASE_URL, 'Mira el disco del servidor local')

  // Lo que se escribe en disco cuenta como memoria del contenedor (src/lib/site/compressed-cache.ts).
  test('las páginas, las tarjetas y los datos se guardan sin escribir nada en disco', async ({
    request,
  }) => {
    for (const path of ['/', `/${seedGuide.slug}`, '/metalogros', `/${seedGuide.slug}/og`]) {
      // Otra prueba puede publicar entre las dos visitas: entonces se repite.
      await expect(async () => {
        const first = await (await request.get(path)).body()
        const again = await request.get(path)
        expect(again.status(), path).toBe(200)
        // La portada dura un minuto: puede tocar justo cuando se renueva.
        expect(again.headers()['x-nextjs-cache'], path).toMatch(/^(HIT|STALE)$/)
        expect((await again.body()).length, path).toBe(first.length)
      }).toPass({ timeout: 10_000 })
    }
    expect(STORED_ON_DISK.flatMap(storedFiles)).toEqual([])
  })
})

test.describe('lo publicado se ve en la siguiente visita', () => {
  test.skip(!!process.env.SMOKE_BASE_URL, 'Escribe en la base local')

  // Solo campos propios, que caducan una página y no las que miran otras pruebas a la vez.
  // «Navegación» la mira tests/e2e/panel-navegacion.spec.ts; las direcciones, el bloque de abajo.
  for (const { name, collection, slug, data } of [
    {
      name: 'una guía',
      collection: 'quest-guides',
      slug: sharedDungeonGuide.slug,
      data: (text: string | null) => ({ seo: { metaDescription: text } }),
    },
    {
      name: 'una checklist',
      collection: 'checklists',
      slug: indexChecklists.soulsPublished.slug,
      data: (text: string | null) => ({ prerequisites: { intro: text } }),
    },
  ]) {
    const publisher = async (request: APIRequestContext) => {
      const found = await request.get(`/api/${collection}?depth=0&where[slug][equals]=${slug}`)
      const { docs } = (await found.json()) as { docs: { id: number }[] }
      return (text: string | null) =>
        request.patch(`/api/${collection}/${docs[0]!.id}`, {
          data: { ...data(text), _status: 'published' },
        })
    }

    test(`${name}, dos veces seguidas`, async ({ request }) => {
      await login(request)
      const publish = await publisher(request)
      const visit = async () => (await request.get(`/${slug}`)).text()
      try {
        for (const text of ['Primera versión publicada.', 'Segunda versión publicada.']) {
          await visit()
          expect(await visit()).not.toContain(text)
          expect((await publish(text)).ok()).toBe(true)
          expect(await visit()).toContain(text)
        }
      } finally {
        await publish(null)
      }
    })

    // La visita que coincide con la publicación puede haber leído lo de antes: no puede quedarse
    // guardada (src/lib/site/compressed-cache.ts).
    test(`${name}, aunque se publique mientras se genera`, async ({ request }) => {
      await login(request)
      const publish = await publisher(request)
      try {
        for (let round = 0; round < 6; round++) {
          const text = `Publicada en la vuelta ${round}.`
          await publish(`Antes de la vuelta ${round}.`)
          const published = publish(text)
          const during = [0, 15, 30, 60].map(async (wait) => {
            await new Promise((resolve) => setTimeout(resolve, wait))
            await request.get(`/${slug}`)
          })
          await Promise.all([published, ...during])
          expect((await published).ok()).toBe(true)
          expect(await (await request.get(`/${slug}`)).text()).toContain(text)
        }
      } finally {
        await publish(null)
      }
    })
  }
})

// Todas las direcciones inventadas de abajo llevan esta marca.
const MARK = 'zzq'

test.describe('direcciones desconocidas', () => {
  test.skip(!!process.env.SMOKE_BASE_URL, 'Escribe en la base local')

  // Next marca con x-nextjs-cache todo lo que guarda, también la primera vez (MISS).
  test('cada una es un 404 que no se guarda, ni en el servidor ni en la CDN', async ({
    request,
  }) => {
    // Una primera de cada forma para que el layout y sus lecturas ya estén en caché.
    const shapes = [
      (n: string) => `/${MARK}-azar-${n}`,
      (n: string) => `/f${MARK}${n}.php`,
      (n: string) => `/WP-Login${MARK}${n}`,
      (n: string) => `/mix_${MARK}${n}`,
      (n: string) => `/deep${MARK}${n}/x${n}`,
      (n: string) => `/a/b/c${MARK}${n}`,
      (n: string) => `/checklists/${MARK}${n}`,
      (n: string) => `/metalogros/${MARK}${n}`,
      (n: string) => `/guias-dofus/${MARK}${n}`,
      (n: string) => `/${MARK}-azar-${n}/og`,
    ]
    for (const shape of shapes) await request.get(shape('calentar'))
    for (let n = 0; n < 8; n++) {
      for (const shape of shapes) {
        const path = shape(String(n))
        const response = await request.get(path)
        expect(response.status(), path).toBe(404)
        expect(response.headers()['cache-control'], path).not.toMatch(/s-maxage/)
        expect(response.headers()['x-nextjs-cache'], path).toBeUndefined()
      }
    }
  })

  test('la consulta del proxy no responde a quien no lleva su contraseña', async ({ request }) => {
    const response = await request.get(`/slug-conocido?slug=${seedGuide.slug}`)
    expect(response.status()).toBe(404)
    expect(await response.text()).toBe('')
  })

  // El proxy responde con una copia en memoria de la lista (src/lib/redirects/slug-snapshot.ts):
  // lo que se guarda en el panel no puede esperar a que caduque.
  test('publicar, cambiar de dirección, redirigir y despublicar se ven en la siguiente visita', async ({
    request,
  }) => {
    await login(request)
    const slug = `${MARK}-recien-publicada`
    const status = async (path: string) => (await request.get(path, { maxRedirects: 0 })).status()
    const movedTo = async (path: string) => {
      const response = await request.get(path, { maxRedirects: 0 })
      expect(response.status(), path).toBe(308)
      return new URL(response.headers().location, 'http://localhost').pathname
    }
    let pageId: number | undefined
    try {
      // La lista ya está leída, y la dirección, preguntada: sin caducarla sería un 404.
      expect(await status(`/${slug}`)).toBe(404)
      expect(await status(`/${slug}`)).toBe(404)

      const created = await request.post('/api/pages', {
        data: { title: 'Recién publicada', slug, state: 'published', _status: 'published' },
      })
      expect(created.ok()).toBe(true)
      pageId = ((await created.json()) as { doc: { id: number } }).doc.id
      expect(await status(`/${slug}`)).toBe(200)

      const renamed = await request.patch(`/api/pages/${pageId}`, {
        data: { slug: `${slug}-dos`, _status: 'published' },
      })
      expect(renamed.ok()).toBe(true)
      expect(await status(`/${slug}-dos`)).toBe(200)
      expect(await movedTo(`/${slug}`)).toBe(`/${slug}-dos`)

      expect(await status(`/${slug}-vieja`)).toBe(404)
      const redirect = await request.post('/api/redirects', {
        data: { from: `${slug}-vieja`, to: seedGuide.slug },
      })
      expect(redirect.ok()).toBe(true)
      expect(await movedTo(`/${slug}-vieja`)).toBe(`/${seedGuide.slug}`)

      const unpublished = await request.patch(`/api/pages/${pageId}`, {
        data: { _status: 'draft' },
      })
      expect(unpublished.ok()).toBe(true)
      expect(await status(`/${slug}-dos`)).toBe(404)
    } finally {
      if (pageId) await request.delete(`/api/pages/${pageId}`)
      await request.delete(`/api/redirects?where[from][like]=${slug}`)
    }
  })

  test('lo que sí existe sigue como antes: la redirección de un slug cambiado, lo no publicado y lo antiguo', async ({
    request,
  }) => {
    const moved = await request.get(`/${seedRedirect.from}`, { maxRedirects: 0 })
    expect(moved.status()).toBe(308)
    expect(moved.headers().location).toContain(`/${seedRedirect.to}`)
    expect((await request.get(`/${draftGuide.slug}`)).status()).toBe(404)
    expect((await request.get('/home', { maxRedirects: 0 })).status()).toBe(301)
    expect((await request.get(`/${seedGuide.slug}`)).status()).toBe(200)
    // Los archivos de public/, la tarjeta de una página y las demás rutas propias.
    expect((await request.get('/img/marca/logo.png')).status()).toBe(200)
    expect((await request.get(`/${seedGuide.slug}/og`)).status()).toBe(200)
    expect((await request.get('/robots.txt')).status()).toBe(200)
    expect((await request.get('/sitemap.xml')).status()).toBe(200)
    expect((await request.get('/checklists/')).status()).toBe(200)
  })
})
