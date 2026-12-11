import type { Browser, BrowserContext, Page } from '@playwright/test'

import {
  ORIGIN,
  SESSION_COOKIE,
  freshEmail,
  newClient,
  registerVerified,
  sessionCookieOf,
  signIn,
} from './cuentas-api'

/**
 * Un miembro nuevo con la sesión ya puesta en un navegador: se registra y verifica por la API
 * (aún no hay prueba de /entrar aquí), entra, y la cookie de sesión pasa al contexto.
 */
export async function signedInBrowser(
  playwright: Parameters<typeof newClient>[0],
  browser: Browser,
): Promise<{ context: BrowserContext; page: Page; email: string; cookie: string }> {
  const client = await newClient(playwright)
  const email = await registerVerified(client, freshEmail())
  const pair = sessionCookieOf(await signIn(client, email))
  await client.dispose()
  if (!pair) throw new Error('El servidor no devolvió la cookie de sesión')

  const context = await browser.newContext({ baseURL: ORIGIN })
  await context.addCookies([
    { name: SESSION_COOKIE, value: pair.slice(SESSION_COOKIE.length + 1), url: ORIGIN },
  ])
  return { context, page: await context.newPage(), email, cookie: pair }
}
