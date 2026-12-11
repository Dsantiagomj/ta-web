import type { Browser, BrowserContext, Page } from '@playwright/test'

import {
  GOOD_PASSWORD,
  freshIp,
  ORIGIN,
  SESSION_COOKIE,
  newClient,
  registerVerified,
  sessionCookieOf,
  signIn,
} from './cuentas-api'

// Lo común de las pruebas E2E de /cuenta: un miembro verificado, y un navegador que ya trae su
// sesión (la cookie sale de la API HTTP, como la de /entrar, que aún no tiene pantalla propia).
export type SignedInMember = {
  email: string
  password: string
  context: BrowserContext
  page: Page
}

/** Crea un miembro verificado, entra por la API y abre una página con su cookie de sesión. */
export async function signedInMember(
  playwright: Parameters<typeof newClient>[0],
  browser: Browser,
  { password = GOOD_PASSWORD }: { password?: string } = {},
): Promise<SignedInMember> {
  const client = await newClient(playwright)
  const email = await registerVerified(client, undefined, password)
  const response = await signIn(client, email, password)
  const pair = sessionCookieOf(response)
  await client.dispose()
  if (!pair) throw new Error('La entrada no devolvió la cookie de sesión')
  const value = pair.slice(`${SESSION_COOKIE}=`.length)

  const context = await browser.newContext({
    baseURL: ORIGIN,
    // Los límites de /api/auth cuentan por IP: cada miembro, la suya.
    extraHTTPHeaders: { 'x-real-ip': freshIp() },
  })
  await context.addCookies([{ name: SESSION_COOKIE, value, url: ORIGIN }])
  return { email, password, context, page: await context.newPage() }
}
