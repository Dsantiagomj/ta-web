import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

import { seedChecklists } from './seed/checklists'
import { indexChecklists } from './seed/checklists-index'
import { draftGuide, E2E_PANEL_USER_6, seedGuide } from './seed/guides'
import { seedRedirect } from './seed/redirects'

// Las páginas públicas se guardan una vez (ISR) y la CDN las guarda: lo que no puede pasar es
// que un borrador entre en una página guardada, ni que cada dirección inventada deje una
// entrada en disco. Cuenta propia: cada inicio de sesión reescribe las sesiones de la cuenta.

async function login(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post('/api/users/login', { data: E2E_PANEL_USER_6 })
  expect(response.ok()).toBe(true)
}

test.describe('cabeceras de caché', () => {
  for (const path of ['/', `/${seedGuide.slug}`, '/checklists', '/metalogros', '/guias-dofus']) {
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

  test('la búsqueda y la comprobación de vida no se guardan', async ({ request }) => {
    for (const path of ['/buscar?q=es', '/api/health']) {
      const response = await request.get(path)
      expect(response.headers()['cache-control'], path).toMatch(/no-store|private/)
      expect(response.headers()['x-nextjs-cache'], path).toBeUndefined()
    }
  })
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

  test('los detalles de una checklist en borrador: solo con sesión y ?vista-previa=1, y privados', async ({
    request,
  }) => {
    const details = `/api/checklists/${indexChecklists.draft.slug}/details`
    // Sin sesión nunca hay datos de un borrador, pida lo que pida.
    expect((await request.get(details)).status()).toBe(404)
    expect((await request.get(`${details}?vista-previa=1`)).status()).toBe(404)

    await login(request)
    // Con sesión, pero sin pedir la vista previa: lo publicado, que no existe.
    expect((await request.get(details)).status()).toBe(404)
    const preview = await request.get(`${details}?vista-previa=1`)
    expect(preview.status()).toBe(200)
    expect(preview.headers()['cache-control']).toBe('private, no-store')
  })

  test('los detalles de una checklist publicada siguen siendo públicos', async ({ request }) => {
    const response = await request.get(`/api/checklists/${seedChecklists.nebuloso.slug}/details`)
    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toMatch(/^public, max-age=300\b/)
  })
})

const ROUTE_CACHE = join('.next', 'server', 'route-cache')

function storedFiles(dir: string): number {
  try {
    return readdirSync(dir).reduce((count, name) => {
      const path = join(dir, name)
      return count + (statSync(path).isDirectory() ? storedFiles(path) : 1)
    }, 0)
  } catch {
    return 0
  }
}

test.describe('direcciones desconocidas', () => {
  test.skip(!!process.env.SMOKE_BASE_URL, 'Mira la caché en disco del servidor local')

  test('cada una es un 404 que no se guarda, ni en disco ni en la CDN', async ({ request }) => {
    // Una primera para que el layout y sus lecturas ya estén en caché.
    await request.get('/zz-azar-calentar')
    const before = storedFiles(ROUTE_CACHE)
    for (let n = 0; n < 40; n++) {
      const response = await request.get(`/zz-azar-${n}`)
      expect(response.status()).toBe(404)
      expect(response.headers()['cache-control']).not.toMatch(/s-maxage/)
      expect(response.headers()['x-nextjs-cache']).toBeUndefined()
    }
    expect(storedFiles(ROUTE_CACHE)).toBeLessThanOrEqual(before)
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
  })
})
