// Guardas de las pantallas dinámicas de miembros. Leen la sesión, así que solo las importan
// rutas `force-dynamic` (/entrar, /cuenta), nunca una página ISR: la prueba member-viewer-isr
// lo vigila. El destino de vuelta pasa siempre por `safeNextPath`.
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'

import { getAccount, type Account } from './account'
import { hasCharacter, welcomeHref } from './client/character'
import { entrarHref, safeNextPath } from './client/next-path'
import { membersEnabled } from './flags'
import { getViewer } from './viewer'

export type MemberAccount = Extract<Account, { signedIn: true }>

/** Quién mira en esta petición, leído una sola vez (una consulta de sesión y otra de Premium). */
export const currentViewer = cache(async () => getViewer(await headers()))

/**
 * La cuenta de esta petición, leída una sola vez aunque la pidan la layout de las pestañas y la
 * página (`cache` de React dura lo que dura la petición).
 */
export const currentAccount = cache(async (): Promise<Account> =>
  getAccount(await headers(), { viewer: await currentViewer() }),
)

/** La cuenta de quien mira, o redirige a /entrar con `?next=` (la ruta a la que volver). */
export async function requireMember(nextPath: string): Promise<MemberAccount> {
  // El layout ya responde 404, pero Next pinta layout y página a la vez: la página no debe
  // leer la sesión (ni levantar Payload) con las cuentas apagadas.
  if (!membersEnabled(process.env)) notFound()
  const account = await currentAccount()
  if (!account.signedIn) redirect(entrarHref(nextPath))
  return account
}

/**
 * Para /entrar: quien ya tiene sesión va a `next` (validado) o, sin él, a /cuenta. Si aún no
 * creó su personaje (la cuenta recién verificada llega aquí), antes pasa por
 * /cuenta/bienvenida, que luego sigue a `next` (S3).
 */
export async function redirectIfSignedIn(next?: string | null): Promise<void> {
  if (!membersEnabled(process.env)) notFound()
  const account = await currentAccount()
  if (!account.signedIn) return
  redirect(hasCharacter(account.profiles) ? safeNextPath(next) : welcomeHref(next))
}
