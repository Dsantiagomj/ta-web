import type { Browser } from '@playwright/test'

import { newClient } from './cuentas-api'
import { signedInBrowser } from './cuentas-personaje'
import { grantPremium } from './cuentas-premium'

/** El segundo personaje del equipo de las pruebas (el primero es Lin, de `signedInBrowser`). */
export const SECOND_CHARACTER = { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 }

/**
 * Un miembro Premium con dos personajes, Lin (el activo) y Kiwi, con la sesión ya puesta en un
 * navegador. Crear el segundo personaje es de Premium: primero se concede.
 */
export async function premiumWithTeam(
  playwright: Parameters<typeof newClient>[0],
  browser: Browser,
) {
  const session = await signedInBrowser(playwright, browser)
  await grantPremium(session.email)
  const owner = await newClient(playwright, { cookie: session.cookie })
  const created = await owner.post('/api/personajes', { data: SECOND_CHARACTER })
  await owner.dispose()
  if (created.status() !== 201) throw new Error(`No se creó a Kiwi: ${created.status()}`)
  return session
}
