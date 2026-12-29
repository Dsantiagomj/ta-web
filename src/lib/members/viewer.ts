// Quién mira (ENT-3): lee la sesión de Better Auth de las cabeceras de la petición y, si hay
// miembro, sus derechos de Premium. Es lo único que decide acceso a datos de Premium: solo
// lo importan manejadores de ruta y rutas dinámicas, nunca una página ISR (AGENTS.md,
// Members and progress; docs/legacy/security.md, «Where Premium is checked»). Una prueba
// de unidad (member-viewer-isr) falla si una ruta ISR llega hasta aquí.
import { eq } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { getMemberAuth } from './auth'
import { isPremium, premiumEndedAt } from './entitlements'
import { member, memberEntitlement } from './schema'

export type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** Lo mínimo que `getViewer` pide a Better Auth: leer la sesión de unas cabeceras. */
type SessionReader = {
  api: {
    getSession(context: { headers: Headers; query?: { disableCookieCache?: boolean } }): Promise<{
      user: { id: string; name: string; email: string; image?: string | null }
    } | null>
  }
}

/**
 * El plan de quien mira: «Cuenta gratis», «Premium» o «Premium terminado» (tuvo algún derecho,
 * pero ninguno da acceso ahora).
 */
export type ViewerPlan = 'free' | 'premium' | 'lapsed'

export type Viewer =
  | { signedIn: false }
  | {
      signedIn: true
      memberId: string
      name: string
      email: string
      image: string | null
      premium: boolean
      plan: ViewerPlan
      /** Con «Premium terminado», cuándo dejó de tenerlo. */
      endedAt?: number
    }

export type ViewerDeps = {
  auth?: SessionReader
  db?: Drizzle
  /** El reloj, para las pruebas. */
  now?: Date
  /** Mira la sesión en la base, sin la caché de la cookie, que la da por buena unos minutos más. */
  fresh?: boolean
}

/** La base de Payload, para quien no recibe una en las pruebas. */
export async function memberDb(): Promise<Drizzle> {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  return (await getPayload({ config })).db.drizzle
}

/**
 * El miembro de la petición y si es Premium ahora. Sin sesión válida, anónimo. Las filas se
 * leen en cada llamada: un derecho revocado corta el acceso al instante, sin esperar a que
 * caduque la cookie.
 */
export async function getViewer(headers: Headers, deps: ViewerDeps = {}): Promise<Viewer> {
  const auth = deps.auth ?? (await getMemberAuth())
  const session = await auth.api.getSession({
    headers,
    ...(deps.fresh && { query: { disableCookieCache: true } }),
  })
  if (!session) return { signedIn: false }

  const db = deps.db ?? (await memberDb())
  // El miembro y sus derechos en una consulta. Sin la fila del miembro (cuenta borrada, y la
  // caché de la cookie de sesión aún lo da por dentro unos minutos) es anónimo.
  const found = await db
    .select({
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
      updatedAt: memberEntitlement.updatedAt,
    })
    .from(member)
    .leftJoin(memberEntitlement, eq(memberEntitlement.memberId, member.id))
    .where(eq(member.id, session.user.id))
  if (found.length === 0) return { signedIn: false }
  const rows = found.flatMap((row) => (row.status === null ? [] : [{ ...row, status: row.status }]))

  const premium = isPremium(rows, deps.now ?? new Date())
  return {
    signedIn: true,
    memberId: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
    premium,
    plan: premium ? 'premium' : rows.length > 0 ? 'lapsed' : 'free',
    ...(!premium && rows.length > 0 && { endedAt: premiumEndedAt(rows) }),
  }
}
