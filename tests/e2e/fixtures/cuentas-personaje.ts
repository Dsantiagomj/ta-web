import type { Browser, BrowserContext, Page } from '@playwright/test'

import {
  ORIGIN,
  memberCookies,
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
  {
    character = DEFAULT_CHARACTER,
    serviceWorkers,
    viewport,
  }: {
    character?: Record<string, unknown> | null
    /**
     * `block` si la prueba da Premium y corta, retiene o contesta peticiones con `page.route`: con
     * Premium la página registra el service worker y WebKit puede no pasar por ahí lo que pide, así
     * que la prueba seguiría con la red puesta sin avisar. También para medir lo que se baja: lo que
     * da el service worker cuenta como 0 KB.
     */
    serviceWorkers?: 'allow' | 'block'
    /** `null` si la prueba mira el tamaño de una ventana: el simulado no cambia con `resizeTo`. */
    viewport?: null
  } = {},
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

  const context = await browser.newContext({ baseURL: ORIGIN, serviceWorkers, viewport })
  await context.addCookies(memberCookies(pair))
  return { context, page: await context.newPage(), email, cookie: pair }
}
