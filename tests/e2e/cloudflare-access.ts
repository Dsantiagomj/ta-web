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

/** Añade el service token a cada petición de la página a la propia app. */
export async function sendAccessToken(page: Page, baseURL: string | undefined): Promise<void> {
  const headers = accessHeaders()
  if (!headers || !baseURL) return
  await page.route(
    (url) => isAppRequest(url, baseURL),
    (route) => route.continue({ headers: { ...route.request().headers(), ...headers } }),
  )
}
