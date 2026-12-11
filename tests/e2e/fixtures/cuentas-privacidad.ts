import { expect, type BrowserContext, type Page } from '@playwright/test'

import {
  GOOD_PASSWORD,
  ORIGIN,
  SESSION_COOKIE,
  newClient,
  registerVerified,
  sessionCookieOf,
  signIn,
} from './cuentas-api'

// Lo común de las pruebas de /cuenta/privacidad (AUTH-11): un miembro de verdad, con sesión
// abierta en el navegador. Se registra y entra por la API (con su propia IP, como el resto de
// pruebas de cuentas) y la cookie de sesión pasa al contexto del navegador.
type Playwright = Parameters<typeof newClient>[0]

export async function signedInMember(
  playwright: Playwright,
  context: BrowserContext,
): Promise<{ email: string; password: string }> {
  const client = await newClient(playwright)
  const email = await registerVerified(client)
  const entered = await signIn(client, email)
  expect(entered.status()).toBe(200)
  const pair = sessionCookieOf(entered)!
  await context.addCookies([
    { name: SESSION_COOKIE, value: pair.slice(SESSION_COOKIE.length + 1), url: ORIGIN },
  ])
  await client.dispose()
  return { email, password: GOOD_PASSWORD }
}

export const privacidadUrl = '/cuenta/privacidad'

/** Abre «Eliminar mi cuenta…» y devuelve el diálogo. */
export async function openDeleteDialog(page: Page) {
  await page.getByRole('button', { name: 'Eliminar mi cuenta…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Eliminar tu cuenta' })
  await expect(dialog).toBeVisible()
  return dialog
}
