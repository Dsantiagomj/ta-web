// Guardas de las pantallas dinámicas de miembros. Leen la sesión, así que solo las importan
// rutas `force-dynamic` (/entrar, /cuenta), nunca una página ISR: la prueba member-viewer-isr
// lo vigila. El destino de vuelta pasa siempre por `safeNextPath`.
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { getAccount, type Account } from './account'
import { entrarHref, safeNextPath } from './client/next-path'

export type MemberAccount = Extract<Account, { signedIn: true }>

/** La cuenta de quien mira, o redirige a /entrar con `?next=` (la ruta a la que volver). */
export async function requireMember(nextPath: string): Promise<MemberAccount> {
  const account = await getAccount(await headers())
  if (!account.signedIn) redirect(entrarHref(nextPath))
  return account
}

/** Para /entrar: quien ya tiene sesión va a `next` (validado) o, sin él, a /cuenta. */
export async function redirectIfSignedIn(next?: string | null): Promise<void> {
  const account = await getAccount(await headers())
  if (account.signedIn) redirect(safeNextPath(next))
}
