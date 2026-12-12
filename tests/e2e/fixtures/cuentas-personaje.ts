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

/** El personaje con el que nace el miembro de las pruebas. */
export const DEFAULT_CHARACTER = { name: 'Lin', server: 'Tal Kasha', gender: 'f', breedId: 4 }

/**
 * Un miembro nuevo con la sesión ya puesta en un navegador: se registra y verifica por la API
 * (aún no hay prueba de /entrar aquí), entra, y la cookie de sesión pasa al contexto. El alta no
 * crea personaje: con `character` (por defecto, Lin, Sram mujer de Tal Kasha) se crea por la
 * API; con `null`, el miembro queda sin personaje.
 */
export async function signedInBrowser(
  playwright: Parameters<typeof newClient>[0],
  browser: Browser,
  { character = DEFAULT_CHARACTER }: { character?: Record<string, unknown> | null } = {},
): Promise<{ context: BrowserContext; page: Page; email: string; cookie: string }> {
  const client = await newClient(playwright)
  const email = await registerVerified(client, freshEmail())
  const pair = sessionCookieOf(await signIn(client, email))
  await client.dispose()
  if (!pair) throw new Error('El servidor no devolvió la cookie de sesión')
  if (character !== null) {
    const owner = await newClient(playwright, { cookie: pair })
    const created = await owner.post('/api/personajes', { data: character })
    await owner.dispose()
    if (created.status() !== 201) throw new Error(`No se creó el personaje: ${created.status()}`)
  }

  const context = await browser.newContext({ baseURL: ORIGIN })
  await context.addCookies([
    { name: SESSION_COOKIE, value: pair.slice(SESSION_COOKIE.length + 1), url: ORIGIN },
  ])
  return { context, page: await context.newPage(), email, cookie: pair }
}
