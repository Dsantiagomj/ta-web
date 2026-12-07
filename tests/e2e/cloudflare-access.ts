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

/**
 * La petición con el token, sin que su error lo lleve: Playwright añade a un error de red su
 * «Call log», con las cabeceras de la petición, y CI sube el informe del smoke si falla. El
 * error nuevo tiene el mensaje con el id y el secreto tapados, y nada del original (ni su pila
 * ni su causa). Sin token, el error sale tal cual.
 */
export async function withoutAccessSecret<T>(
  work: () => Promise<T>,
  headers: AccessHeaders | undefined = accessHeaders(),
): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (!headers) throw error
    let message = error instanceof Error ? error.message : String(error)
    for (const value of Object.values(headers))
      message = message.split(value).join('[token de Access]')
    throw new Error(message)
  }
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
      let response = await withoutAccessSecret(
        () => route.fetch({ headers: withToken, maxRedirects: 0 }),
        headers,
      )
      for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
        const location = response.headers()['location']
        if (response.status() < 300 || response.status() > 399 || !location) break
        const next = new URL(location, response.url())
        if (!isAppRequest(next, baseURL)) break
        response = await withoutAccessSecret(
          () => route.fetch({ url: next.href, headers: withToken, maxRedirects: 0 }),
          headers,
        )
      }
      await route.fulfill({ response })
    },
  )
}
