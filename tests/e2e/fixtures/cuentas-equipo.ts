import type { Browser } from '@playwright/test'

import { newClient } from './cuentas-api'
import { signedInBrowser } from './cuentas-personaje'
import { grantPremium } from './cuentas-premium'

/** El segundo personaje del equipo de las pruebas (el primero es Lin, de `signedInBrowser`). */
export const SECOND_CHARACTER = { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 }

/** Una compañera de Lin en su servidor, que es multicuenta: con ella hay equipo que marcar. */
export const TEAM_MATE = { name: 'Nara', server: 'Tal Kasha', gender: 'f', breedId: 6 }

/**
 * Un miembro Premium con dos personajes, Lin (el activo) y Kiwi, y los que se pidan de más, con la
 * sesión ya puesta en un navegador. Crear el segundo personaje es de Premium: primero se concede.
 */
export async function premiumWithTeam(
  playwright: Parameters<typeof newClient>[0],
  browser: Browser,
  more: (typeof SECOND_CHARACTER)[] = [],
) {
  const session = await signedInBrowser(playwright, browser)
  await grantPremium(session.email)
  const owner = await newClient(playwright, { cookie: session.cookie })
  for (const data of [SECOND_CHARACTER, ...more]) {
    const created = await owner.post('/api/personajes', { data })
    if (created.status() !== 201) throw new Error(`No se creó a ${data.name}: ${created.status()}`)
  }
  await owner.dispose()
  return session
}
