// Da el regalo de Navidad (gift.ts) a una cuenta recién creada. Lo llama `user.create.after` en
// auth.ts, antes de que exista la sesión: la primera visita ya es Premium.
import { and, eq, gt, sql } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'

import { GIFT_ENDS, GIFT_PLAN, giftOpen } from './gift'
import { member, memberEntitlement } from './schema'
import type { Drizzle } from './viewer'

type Env = Record<string, string | undefined>

/** El código de Postgres de un error, aunque Drizzle lo envuelva; o el nombre del error. */
function reasonOf(error: unknown): string {
  for (let current = error; typeof current === 'object' && current !== null;) {
    const { code, cause } = current as { code?: unknown; cause?: unknown }
    if (typeof code === 'string') return code
    current = cause
  }
  return error instanceof Error ? error.name : 'Error'
}

/** Avisa a Sentry con un error nuevo, sin la causa: el de Drizzle lleva los valores de la consulta. */
function report(action: 'dar' | 'leer', error: unknown): void {
  captureException(new Error(`No se pudo ${action} el regalo de Navidad (${reasonOf(error)})`), {
    tags: { operation: 'sign-up-gift' },
  })
}

/**
 * Añade el derecho si el regalo sigue abierto y la cuenta nunca lo tuvo (uno revocado no vuelve).
 * Nunca lanza: sin regalo, el registro sigue. Bloquea la fila del miembro antes de mirar, así que
 * dos a la vez sobre la misma cuenta se turnan; quien lo reparta por fuera tiene que hacer lo mismo.
 */
export async function giveSignUpGift(
  db: Drizzle,
  { memberId, env, now }: { memberId: string; env: Env; now: Date },
): Promise<void> {
  if (!giftOpen(env, now)) return
  try {
    await db.transaction(async (tx) => {
      // Un bloqueo ajeno no puede dejar el registro esperando.
      await tx.execute(sql`set local lock_timeout = '2s'`)
      const [found] = await tx
        .select({ id: member.id })
        .from(member)
        .where(eq(member.id, memberId))
        .for('update')
      if (!found) return
      const [given] = await tx
        .select({ id: memberEntitlement.id })
        .from(memberEntitlement)
        .where(and(eq(memberEntitlement.memberId, memberId), eq(memberEntitlement.plan, GIFT_PLAN)))
        .limit(1)
      if (given) return
      await tx.insert(memberEntitlement).values({
        memberId,
        source: 'manual',
        plan: GIFT_PLAN,
        status: 'active',
        currentPeriodEnd: GIFT_ENDS,
      })
    })
  } catch (error) {
    report('dar', error)
  }
}

/**
 * Si esa cuenta tiene el regalo vigente: la bienvenida solo lo cuenta a quien lo recibió. Nunca
 * lanza: la línea es un adorno, y sin ella la persona sigue creando su personaje.
 */
export async function hasSignUpGift(db: Drizzle, email: string, now: Date): Promise<boolean> {
  if (now >= GIFT_ENDS) return false
  try {
    const [found] = await db
      .select({ id: memberEntitlement.id })
      .from(memberEntitlement)
      .innerJoin(member, eq(member.id, memberEntitlement.memberId))
      .where(
        and(
          eq(member.email, email),
          eq(memberEntitlement.plan, GIFT_PLAN),
          eq(memberEntitlement.status, 'active'),
          gt(memberEntitlement.currentPeriodEnd, now),
        ),
      )
      .limit(1)
    return found !== undefined
  } catch (error) {
    report('leer', error)
    return false
  }
}
