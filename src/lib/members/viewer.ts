// Quién mira (ENT-3): lee la sesión de Better Auth de las cabeceras de la petición y, si hay
// miembro, sus derechos de Premium. Es lo único que decide acceso a datos de Premium: solo
// lo importan manejadores de ruta y rutas dinámicas, nunca una página ISR (AGENTS.md,
// Members and progress; docs/legacy/security.md, «Where Premium is checked»). Una prueba
// de unidad (member-viewer-isr) falla si una ruta ISR llega hasta aquí.
import { eq } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { getMemberAuth } from './auth'
import { isPremium } from './entitlements'
import { memberEntitlement } from './schema'

type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** Lo mínimo que `getViewer` pide a Better Auth: leer la sesión de unas cabeceras. */
type SessionReader = {
  api: {
    getSession(context: { headers: Headers }): Promise<{
      user: { id: string; name: string; image?: string | null }
    } | null>
  }
}

export type Viewer =
  | { signedIn: false }
  | { signedIn: true; memberId: string; name: string; image: string | null; premium: boolean }

export type ViewerDeps = {
  auth?: SessionReader
  db?: Drizzle
  /** El reloj, para las pruebas. */
  now?: Date
}

async function defaultDb(): Promise<Drizzle> {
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
  const session = await auth.api.getSession({ headers })
  if (!session) return { signedIn: false }

  const db = deps.db ?? (await defaultDb())
  const rows = await db
    .select({
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
    })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.memberId, session.user.id))

  return {
    signedIn: true,
    memberId: session.user.id,
    name: session.user.name,
    image: session.user.image ?? null,
    premium: isPremium(rows, deps.now ?? new Date()),
  }
}
