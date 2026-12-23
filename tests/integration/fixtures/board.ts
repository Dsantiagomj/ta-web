import { randomUUID } from 'node:crypto'

import { inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import { POST_TTL_MS } from '@/lib/board/rules'
import {
  member,
  memberEntitlement,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberProfile,
} from '@/lib/members/schema'

export type Person = { id: string; email: string; profile: string; name: string }

/** Miembros, anuncios y mensajes de prueba, escritos directamente en la base. */
export function boardFixtures(payload: () => Payload) {
  const created: string[] = []
  const db = () => payload().db.drizzle
  let lastMessage = 0

  return {
    async person(
      name: string,
      options: { premium?: boolean; server?: string | null; breedId?: number | null } = {},
    ) {
      const id = `tablero-${randomUUID()}`
      const email = `${id}@torrentearcano.test`
      await db()
        .insert(member)
        .values({ id, name: `Cuenta de ${name}`, email, emailVerified: true })
      created.push(id)
      if (options.premium) {
        await db()
          .insert(memberEntitlement)
          .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
      }
      const [profile] = await db()
        .insert(memberProfile)
        .values({
          memberId: id,
          name,
          breedId: options.breedId === undefined ? 1 : options.breedId,
          gender: 'f',
          server: options.server === undefined ? 'Tal Kasha' : options.server,
          isDefault: true,
        })
        .returning({ id: memberProfile.id })
      return { id, email, name, profile: profile!.id } satisfies Person
    },

    async post(author: Person, values: Partial<typeof memberPost.$inferInsert> = {}) {
      const createdAt = values.createdAt ?? new Date()
      const [post] = await db()
        .insert(memberPost)
        .values({
          memberId: author.id,
          profileId: author.profile,
          targetKind: 'dungeon',
          targetRef: '104',
          targetName: 'Rey Nidas',
          server: 'Tal Kasha',
          level: 200,
          needed: 3,
          body: `Anuncio de ${author.name}`,
          createdAt,
          expiresAt: new Date(createdAt.getTime() + POST_TTL_MS),
          ...values,
        })
        .returning()
      await db()
        .insert(memberPostPerson)
        .values({ postId: post!.id, memberId: author.id, profileId: author.profile })
      return post!
    },

    async message(
      postId: string,
      who: Person,
      body: string,
      values: Partial<typeof memberPostMessage.$inferInsert> = {},
    ) {
      await db()
        .insert(memberPostPerson)
        .values({ postId, memberId: who.id, profileId: who.profile })
        .onConflictDoNothing()
      // Cada mensaje después del anterior: en el mismo milisegundo, el orden lo decidiría el id.
      lastMessage = Math.max(Date.now(), lastMessage + 1)
      const [message] = await db()
        .insert(memberPostMessage)
        .values({ postId, memberId: who.id, body, createdAt: new Date(lastMessage), ...values })
        .returning()
      return message!
    },

    async cleanup() {
      if (created.length > 0) await db().delete(member).where(inArray(member.id, created))
    },
  }
}
