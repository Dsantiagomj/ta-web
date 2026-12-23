import { randomUUID } from 'node:crypto'

import { inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import {
  member,
  memberEntitlement,
  memberProfile,
  memberProgress,
  memberSession,
  memberTrade,
  memberTradeItem,
  memberTradeList,
} from '@/lib/members/schema'
import { TURN_TTL_MS, type TradeSoul } from '@/lib/trades/rules'

/** Las almas que tiene: su id y cuántas. */
export type Souls = Record<number, number>
export type Trader = { id: string; email: string; profile: string; name: string; server: string }

type PersonOptions = {
  premium?: boolean
  server?: string
  souls?: Souls
  /** Ofrece sus repetidas. */
  listed?: boolean
  /** Cuándo entró por última vez; `null`, sin ninguna sesión abierta. */
  seenAt?: Date | null
}

/** Personajes con sus almas e intercambios de prueba, escritos directamente en la base. */
export function tradeFixtures(payload: () => Payload, now: Date) {
  const created: string[] = []
  const db = () => payload().db.drizzle

  async function souls(profileId: string, counts: Souls, removed = false) {
    const entries = Object.entries(counts)
    if (entries.length === 0) return
    await db()
      .insert(memberProgress)
      .values(
        entries.map(([key, n]) => ({
          profileId,
          kind: 'soul' as const,
          key,
          value: n > 1 ? { n } : true,
          at: now.getTime(),
          removed,
        })),
      )
  }

  /** Otro personaje de la misma cuenta. */
  async function character(memberId: string, name: string, options: PersonOptions = {}) {
    const [profile] = await db()
      .insert(memberProfile)
      .values({ memberId, name, breedId: 1, gender: 'f', server: options.server ?? 'Tal Kasha' })
      .returning({ id: memberProfile.id })
    await souls(profile!.id, options.souls ?? {})
    if (options.listed) {
      await db()
        .insert(memberTradeList)
        .values({ profileId: profile!.id, listedAt: new Date(0) })
    }
    return profile!.id
  }

  return {
    souls,
    character,

    /** Con Premium, publicada y vista ahora, si no se dice otra cosa. */
    async person(name: string, options: PersonOptions = {}): Promise<Trader> {
      const { premium = true, listed = true, server = 'Tal Kasha', seenAt = now } = options
      const id = `almas-${randomUUID()}`
      const email = `${id}@torrentearcano.test`
      await db()
        .insert(member)
        .values({ id, name: `Cuenta de ${name}`, email, emailVerified: true })
      created.push(id)
      if (premium) {
        await db()
          .insert(memberEntitlement)
          .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
      }
      if (seenAt) {
        await db()
          .insert(memberSession)
          .values({
            id: `s-${id}`,
            token: `t-${id}`,
            userId: id,
            expiresAt: new Date(now.getTime() + 86_400_000),
            updatedAt: seenAt,
          })
      }
      const profile = await character(id, name, { ...options, listed, server })
      return { id, email, profile, name, server }
    },

    async trade(
      from: Trader,
      to: Trader,
      sides: { from?: TradeSoul[]; to?: TradeSoul[]; round?: number },
      values: Partial<typeof memberTrade.$inferInsert> = {},
    ) {
      const { round = 1 } = sides
      const [trade] = await db()
        .insert(memberTrade)
        .values({
          server: from.server,
          fromMemberId: from.id,
          fromProfileId: from.profile,
          toMemberId: to.id,
          toProfileId: to.profile,
          round,
          createdAt: now,
          expiresAt: new Date(now.getTime() + TURN_TTL_MS),
          ...values,
        })
        .returning()
      const items = (['from', 'to'] as const).flatMap((side) =>
        (sides[side] ?? []).map((soul) => ({ tradeId: trade!.id, round, side, ...soul })),
      )
      if (items.length > 0) await db().insert(memberTradeItem).values(items)
      return trade!
    },

    async cleanup() {
      if (created.length > 0) await db().delete(member).where(inArray(member.id, created))
    },
  }
}
