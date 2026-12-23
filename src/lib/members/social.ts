// Entrar con Google y con Discord y enlazar cuentas (AUTH-4, AUTH-5, AUTH-6). Cada proveedor
// se enciende solo con su id y su secreto; sin ellos la instancia arranca igual y solo queda
// el correo y la clave. Las URL de retorno que hay que registrar en cada consola salen de
// `BETTER_AUTH_URL`: `<origen>/api/auth/callback/google` y `<origen>/api/auth/callback/discord`
// (AGENTS.md, Secrets and environment).
import type { BetterAuthOptions, GenericEndpointContext } from 'better-auth'
import { getOAuthState } from 'better-auth/api'

import { betaAllows } from './flags'

type Env = Record<string, string | undefined>

function pair(env: Env, idKey: string, secretKey: string) {
  const clientId = env[idKey]?.trim()
  const clientSecret = env[secretKey]?.trim()
  // `requireEmailVerification` por proveedor: con el correo sin verificar no se abre sesión
  // (better-auth, oauth2/link-account.mjs, tras crear o encontrar al miembro) y se le manda
  // el enlace de verificación del correo y la clave, como al registrarse con ellos.
  // `disableIdTokenSignIn`: solo se entra por la página del proveedor y su callback, donde están
  // las reglas del correo verificado y del límite por navegador. Un `idToken` recibe 404.
  return clientId && clientSecret
    ? { clientId, clientSecret, requireEmailVerification: true, disableIdTokenSignIn: true }
    : undefined
}

/** Los proveedores sociales de las variables de entorno: solo los que tienen id y secreto. */
export function memberSocialProviders(env: Env) {
  const google = pair(env, 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET')
  const discord = pair(env, 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET')
  return {
    ...(google ? { google } : {}),
    ...(discord
      ? {
          // Los permisos por defecto de Better Auth ya son `identify email`
          // (@better-auth/core, social-providers/discord.mjs); se fijan aquí para que
          // una actualización no los ensanche sin que se note.
          discord: { ...discord, disableDefaultScope: true, scope: ['identify', 'email'] },
        }
      : {}),
  }
}

/**
 * Enlace de cuentas. `trustedProviders` va vacío a propósito: un proveedor «de confianza»
 * enlaza aunque su correo no esté verificado (better-auth, oauth2/link-account.mjs, la
 * condición `!isTrustedProvider && !userInfo.emailVerified`), y aquí ni Google debe
 * enlazar sin correo verificado. Quien decide el enlace automático es `validateMemberUserInfo`.
 * Sin `allowDifferentEmails`, un enlace desde /cuenta exige el mismo correo que el miembro.
 * `requireLocalEmailVerified` (por defecto activo) impide enlazar con un miembro cuyo correo
 * nadie ha verificado.
 */
export const memberAccountLinking = {
  enabled: true,
  trustedProviders: [] as string[],
} satisfies NonNullable<BetterAuthOptions['account']>['accountLinking']

/**
 * La regla del enlace automático, como gancho de `databaseHooks.account.create.before`: al
 * iniciar sesión con un proveedor, si el correo ya es de un miembro que tiene otras cuentas,
 * Better Auth lo enlaza solo cuando el proveedor dice que el correo está verificado. Aquí se
 * añade lo que Better Auth no sabe decir: solo Google enlaza solo. Discord, o cualquier otro,
 * no enlaza ni sin verificar (el ataque de AUTH-6) ni verificado, porque un segundo proveedor
 * se añade desde /cuenta con la sesión abierta. Que el correo de Google esté verificado ya lo
 * exige Better Auth, porque `trustedProviders` va vacío (ver `memberAccountLinking`).
 *
 * Se llama también al crear la primera cuenta de un miembro nuevo (no tiene otras: pasa) y al
 * enlazar desde /cuenta (el estado de OAuth que el servidor firmó con la sesión abierta trae
 * `link`: pasa). Se usa este gancho y no `user.validateUserInfo` porque ese hace fallar toda
 * creación de usuario fuera de una petición (better-auth, db/internal-adapter.mjs,
 * `createUser`), y las pruebas y los scripts crean miembros así.
 */
export async function allowAccountCreate(
  account: { userId: string; providerId: string },
  context: GenericEndpointContext | null,
): Promise<boolean> {
  if (!context?.path.startsWith('/callback/')) return true
  if (account.providerId === 'google') return true
  const state = await getOAuthState()
  if (state?.link) return true
  const accounts = await context.context.internalAdapter.findAccounts(account.userId)
  return accounts.length === 0
}

/**
 * Gancho de `databaseHooks.user.create.before`: un callback de OAuth con el correo sin
 * verificar no crea al miembro. Sin esto, quien entra con un Discord que dice «sin verificar»
 * deja creado un miembro con el correo de la víctima y su cuenta enlazada; cuando la víctima
 * abre el enlace de verificación que le llega, el miembro pasa a verificado y el atacante
 * entra con su Discord por la cuenta ya enlazada. `requireEmailVerification` del proveedor
 * solo mira el correo después de crear (better-auth, oauth2/link-account.mjs), así que no
 * basta. `handleOAuthUserInfo` crea el miembro antes que la cuenta: abortar aquí no deja
 * ninguna de las dos filas, ni sesión ni correo. El registro con correo y clave no pasa por
 * un callback y no cambia.
 */
export function allowUserCreate(
  user: { email?: string | null; emailVerified?: boolean | null },
  context: GenericEndpointContext | null,
  env: Env = {},
  panel: readonly string[] = [],
): boolean {
  // En la beta (OPS-3), un correo fuera de la lista (la del entorno y `panel`, la del panel) no
  // crea miembro por ninguna vía: ni el registro con correo y clave ni un callback de OAuth.
  // Fuera de la beta, `betaAllows` pasa.
  if (!betaAllows(env, user.email ?? '', panel)) return false
  if (!context?.path.startsWith('/callback/')) return true
  return user.emailVerified === true
}
