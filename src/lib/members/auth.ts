// Better Auth para las cuentas de miembros, sobre la instancia de Drizzle de Payload (un solo
// pool de Postgres) y las tablas de ./schema.ts. Solo lo importan rutas dinámicas: una página
// ISR nunca lee la sesión (AGENTS.md, Members and progress; docs/legacy/security.md).
import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { getPayload } from 'payload'

import config from '@payload-config'

import { memberProfile, memberTables } from './schema'

type Env = Record<string, string | undefined>
type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** El nombre de la cookie de sesión; con https sale como `__Secure-ta-session`. */
export const MEMBER_SESSION_COOKIE = 'ta-session'
/** 30 días; cada día de uso la sesión se alarga otros 30. */
export const SESSION_EXPIRES_IN_SECONDS = 30 * 24 * 60 * 60
const SESSION_UPDATE_AGE_SECONDS = 24 * 60 * 60
/** Cuánto se fía de la cookie sin mirar la base: una sesión cerrada dura como mucho esto. */
export const SESSION_COOKIE_CACHE_SECONDS = 5 * 60

/** El nombre del perfil que recibe todo miembro al crearse. */
export const DEFAULT_PROFILE_NAME = 'Principal'

const MIN_SECRET_LENGTH = 32

function secretFrom(env: Env): string | undefined {
  const secret = env.BETTER_AUTH_SECRET?.trim() || undefined
  if (env.NODE_ENV === 'production' && (!secret || secret.length < MIN_SECRET_LENGTH)) {
    throw new Error(
      `BETTER_AUTH_SECRET falta o tiene menos de ${MIN_SECRET_LENGTH} caracteres (openssl rand -hex 32)`,
    )
  }
  return secret
}

/** Las opciones que no dependen de la base. Aún sin métodos de entrada (AUTH-3 en adelante). */
export function memberAuthOptions(env: Env) {
  return {
    secret: secretFrom(env),
    baseURL: env.BETTER_AUTH_URL?.trim() || env.NEXT_PUBLIC_SITE_URL?.trim() || undefined,
    basePath: '/api/auth',
    user: { modelName: 'member' },
    session: {
      modelName: 'member_session',
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      cookieCache: { enabled: true, maxAge: SESSION_COOKIE_CACHE_SECONDS },
    },
    account: { modelName: 'member_account' },
    verification: { modelName: 'member_verification' },
    advanced: {
      // Sin `domain`: la cookie es solo de este host. HttpOnly y SameSite=Lax son los valores
      // de Better Auth; Secure (y el prefijo __Secure-) llegan solos con un origen https.
      cookies: { session_token: { name: MEMBER_SESSION_COOKIE } },
      // Cloudflare pone cf-connecting-ip con la IP del visitante y pisa la que mande el
      // cliente. x-forwarded-for, la de Better Auth por defecto, trae varias direcciones
      // detrás de Cloudflare y Railway, y Better Auth la descartaría.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      // Better Auth apaga la comprobación de Origin y CSRF cuando NODE_ENV=test; aquí va
      // encendida siempre, para que las pruebas vean lo mismo que producción.
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
  } satisfies BetterAuthOptions
}

/**
 * Todo miembro nace con su perfil por defecto (PROG-2): el progreso cuelga de un perfil, así
 * que ningún miembro puede quedarse sin uno. El índice único parcial de `member_profile` hace
 * que repetir el hook no cree un segundo perfil.
 */
function memberDatabaseHooks(db: Drizzle) {
  return {
    user: {
      create: {
        after: async (user: { id: string }) => {
          await db
            .insert(memberProfile)
            .values({ memberId: user.id, name: DEFAULT_PROFILE_NAME, isDefault: true })
            .onConflictDoNothing()
        },
      },
    },
  } satisfies BetterAuthOptions['databaseHooks']
}

export function createMemberAuth<Plugins extends BetterAuthPlugin[] = []>(
  db: Drizzle,
  { env, plugins }: { env: Env; plugins?: Plugins },
) {
  return betterAuth({
    ...memberAuthOptions(env),
    database: drizzleAdapter(db, { provider: 'pg', schema: memberTables }),
    databaseHooks: memberDatabaseHooks(db),
    plugins: plugins ?? ([] as unknown as Plugins),
  })
}

type MemberAuth = ReturnType<typeof createMemberAuth<[]>>

// Una sola instancia por proceso, también entre recargas de módulos en desarrollo.
const globalForAuth = globalThis as unknown as { __taMemberAuth?: Promise<MemberAuth> }

/**
 * La instancia de la app. Perezosa: Payload (y su pool) arranca en la primera petición, no al
 * importar. Si arrancar falla, la siguiente petición lo vuelve a intentar.
 */
export function getMemberAuth(): Promise<MemberAuth> {
  const cached = globalForAuth.__taMemberAuth
  if (cached) return cached
  const created = (async () => {
    const payload = await getPayload({ config })
    return createMemberAuth<[]>(payload.db.drizzle, { env: process.env })
  })().catch((error: unknown) => {
    globalForAuth.__taMemberAuth = undefined
    throw error
  })
  globalForAuth.__taMemberAuth = created
  return created
}
