// Lo que un miembro cambia en el intercambio de almas (C2). Cada escritura es una transacción con el
// mismo orden de cerrojos que el tablero (board/write.ts): la cuenta, su turno, el personaje y lo
// demás. Así ninguna espera a otra que la espera a ella, tampoco al borrar la cuenta.
import { and, eq } from '@payloadcms/db-postgres/drizzle'

import { isBlocked, lockMemberComments } from '@/lib/comments/store'
import { MemberGoneError } from '@/lib/members/gone'
import { premiumOf } from '@/lib/members/groups'
import { holdMember } from '@/lib/members/locks'
import { memberProfile, memberTradeHold, memberTradeList } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import type { TradeSoul } from './rules'

/** Por qué no se pudo. `http.ts` les pone su código de respuesta. */
export type Refusal =
  'not_found' | 'blocked' | 'premium_required' | 'character_required' | 'server_required'

export type ListChange = {
  /** Que otros vean lo que ofrece, o que no. */
  listed?: boolean
  /** Cuántas se guarda de un alma; con 0, ninguna. */
  hold?: TradeSoul
}

/**
 * Publica u oculta las repetidas de un personaje, o se guarda alguna. Publicar pide Premium, clase,
 * servidor y que el panel no haya bloqueado la cuenta. Ocultar y guardarse solo enseñan menos: los
 * puede hacer cualquiera con lo suyo. Devuelve por qué no se pudo, o `null` si quedó hecho.
 */
export function changeList(
  db: Drizzle,
  memberId: string,
  profileId: string,
  { listed, hold }: ListChange,
  clock: () => number,
): Promise<Refusal | null> {
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    if (listed) {
      // El mismo turno que usa el panel al bloquear: nada suyo sale mientras lo bloquean.
      await lockMemberComments(tx, memberId)
      if (await isBlocked(tx, memberId)) return 'blocked'
    }
    const [profile] = await tx
      .select({ breedId: memberProfile.breedId, server: memberProfile.server })
      .from(memberProfile)
      .where(and(eq(memberProfile.id, profileId), eq(memberProfile.memberId, memberId)))
      .for('key share')
    if (!profile) return 'not_found'
    if (listed) {
      if (!(await premiumOf(tx, memberId, new Date(clock())))) return 'premium_required'
      if (profile.breedId === null) return 'character_required'
      if (!profile.server) return 'server_required'
      await tx
        .insert(memberTradeList)
        .values({ profileId, listedAt: new Date(clock()) })
        .onConflictDoNothing()
    } else if (listed === false) {
      await tx.delete(memberTradeList).where(eq(memberTradeList.profileId, profileId))
    }
    if (hold && hold.quantity > 0) {
      await tx
        .insert(memberTradeHold)
        .values({ profileId, ...hold })
        .onConflictDoUpdate({
          target: [memberTradeHold.profileId, memberTradeHold.monsterId],
          set: { quantity: hold.quantity },
        })
    } else if (hold) {
      await tx
        .delete(memberTradeHold)
        .where(
          and(
            eq(memberTradeHold.profileId, profileId),
            eq(memberTradeHold.monsterId, hold.monsterId),
          ),
        )
    }
    return null
  })
}
