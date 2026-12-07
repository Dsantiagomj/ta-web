import type { Page } from '@playwright/test'

// Cloudflare Access protege /admin en producción (docs/legacy/security.md, SEC-1). El smoke
// de producción entra con un service token. Sin las variables no se manda nada: dev y local
// no tienen Access delante. Solo se leen del entorno del proceso, nunca de .env.

type Env = Record<string, string | undefined>

export type AccessHeaders = {
  'CF-Access-Client-Id': string
  'CF-Access-Client-Secret': string
}

export function accessHeaders(env: Env = process.env): AccessHeaders | undefined {
  const id = env.SMOKE_CF_ACCESS_CLIENT_ID?.trim()
  const secret = env.SMOKE_CF_ACCESS_CLIENT_SECRET?.trim()
  if (!id && !secret) return undefined
  if (!id || !secret) {
    const missing = id ? 'SMOKE_CF_ACCESS_CLIENT_SECRET' : 'SMOKE_CF_ACCESS_CLIENT_ID'
    throw new Error(`Falta ${missing}: el service token de Cloudflare Access va completo o no va.`)
  }
  return { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret }
}

/** Mismo origen que la app probada: el token nunca va a media, a las fuentes ni a terceros. */
export function isAppRequest(url: URL, baseURL: string): boolean {
  return url.origin === new URL(baseURL).origin
}

const MAX_REDIRECTS = 10

/**
 * Añade el service token a cada petición de la página a la propia app. Con la autenticación
 * estricta de service tokens, Access no devuelve cookie: cada petición, también cada salto de
 * una redirección dentro del sitio, lleva las cabeceras. Por eso los saltos dentro del sitio
 * se siguen aquí, con el token, y un salto a otro origen (Access con un token caducado manda
 * a su pantalla de acceso) vuelve al navegador, que lo sigue sin el token. Con
 * route.continue, Chromium mantendría las cabeceras también en ese salto.
 */
export async function sendAccessToken(
  page: Page,
  baseURL: string | undefined,
  headers: AccessHeaders | undefined = accessHeaders(),
): Promise<void> {
  if (!headers || !baseURL) return
  await page.route(
    (url) => isAppRequest(url, baseURL),
    async (route) => {
      const withToken = { ...route.request().headers(), ...headers }
      let response = await route.fetch({ headers: withToken, maxRedirects: 0 })
      for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
        const location = response.headers()['location']
        if (response.status() < 300 || response.status() > 399 || !location) break
        const next = new URL(location, response.url())
        if (!isAppRequest(next, baseURL)) break
        response = await route.fetch({ url: next.href, headers: withToken, maxRedirects: 0 })
      }
      await route.fulfill({ response })
    },
  )
}
