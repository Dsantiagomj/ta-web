import { and, count, eq, or } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { boardRateKeys } from '@/lib/board/rules'
import { deleteAccountData, exportAccountData } from '@/lib/members/account-data'
import {
  memberBlock,
  memberCommentBlock,
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'

import { boardFixtures, type Person } from './fixtures/board'
import { startPayload } from './payload'

// El tablero (C1) en «Descargar mis datos» y al eliminar la cuenta: sale todo lo del miembro y
// nada de los demás, y borrar la cuenta borra sus anuncios con la conversación entera y sus
// mensajes en los anuncios de otros.
let payload: Payload
const db = () => payload.db.drizzle
const board = boardFixtures(() => payload)
const NOW = new Date('2027-01-15T12:00:00.000Z')

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await board.cleanup()
  await payload.destroy()
})

const remove = (who: Person) =>
  deleteAccountData(db(), {
    memberId: who.id,
    email: who.email,
    rateKeys: boardRateKeys(who.id),
  })

describe('exportAccountData con el tablero', () => {
  it('sin nada en el tablero, listas vacías', async () => {
    const who = await board.person('Sola')
    const data = await exportAccountData(db(), who.id, NOW)
    expect(data?.board).toEqual({
      posts: [],
      conversations: [],
      messages: [],
      reports: [],
      blocked: [],
    })
  })

  it('lleva sus anuncios, conversaciones, mensajes, reportes y bloqueos, y nada escrito por otros', async () => {
    const lin = await board.person('Lin')
    const kiwi = await board.person('Kiwi')
    const mine = await board.post(lin, { hiddenBy: 'reports' })
    const theirs = await board.post(kiwi)
    const written = await board.message(theirs.id, lin, 'Yo puedo el sábado')
    const secret = await board.message(theirs.id, kiwi, 'Mi teléfono es secreto')
    await board.message(mine.id, kiwi, 'Me apunto a lo tuyo')
    const at = new Date('2027-01-14T10:00:00.000Z')
    await db()
      .insert(memberPostReport)
      .values([
        { postId: theirs.id, reporterId: lin.id, reason: 'spam', createdAt: at },
        {
          postId: theirs.id,
          messageId: secret.id,
          reporterId: lin.id,
          reason: 'other',
          createdAt: at,
        },
        // Quién reportó lo suyo no sale nunca.
        { postId: mine.id, reporterId: kiwi.id, reason: 'offensive', createdAt: at },
      ])
    await db()
      .insert(memberMute)
      .values([
        { memberId: lin.id, mutedId: kiwi.id, profileId: kiwi.profile, createdAt: at },
        // Ni quién lo bloqueó a él.
        { memberId: kiwi.id, mutedId: lin.id, profileId: lin.profile, createdAt: at },
      ])

    // La quitaron de ese grupo.
    await db()
      .update(memberPostPerson)
      .set({ leftAt: at })
      .where(and(eq(memberPostPerson.postId, theirs.id), eq(memberPostPerson.memberId, lin.id)))

    const data = await exportAccountData(db(), lin.id, NOW)

    expect(data?.board.posts).toEqual([
      {
        id: mine.id,
        profileId: lin.profile,
        targetKind: 'dungeon',
        targetRef: '104',
        targetName: 'Rey Nidas',
        server: 'Tal Kasha',
        level: 200,
        needed: 3,
        body: 'Anuncio de Lin',
        status: 'open',
        hidden: true,
        createdAt: mine.createdAt.toISOString(),
        expiresAt: mine.expiresAt.toISOString(),
      },
    ])
    expect(data?.board.conversations).toHaveLength(2)
    expect(data?.board.conversations).toContainEqual({
      postId: theirs.id,
      profileId: lin.profile,
      joinedAt: null,
      leftAt: at.toISOString(),
      lastReadAt: expect.any(String),
    })
    expect(data?.board.messages).toEqual([
      {
        id: written.id,
        postId: theirs.id,
        body: 'Yo puedo el sábado',
        hidden: false,
        createdAt: written.createdAt.toISOString(),
      },
    ])
    expect(data?.board.reports).toHaveLength(2)
    expect(data?.board.reports).toContainEqual({
      postId: theirs.id,
      messageId: secret.id,
      reason: 'other',
      createdAt: at.toISOString(),
    })
    expect(data?.board.blocked).toEqual([{ name: 'Kiwi', createdAt: at.toISOString() }])

    const text = JSON.stringify(data)
    expect(text).not.toContain('Mi teléfono es secreto')
    expect(text).not.toContain('Me apunto a lo tuyo')
    expect(text).not.toContain('Anuncio de Kiwi')
    expect(text).not.toContain('offensive')
    expect(text).not.toContain(kiwi.id)
    expect(text).not.toContain(kiwi.profile)
    expect(text).not.toContain('Cuenta de Kiwi')
  })

  it.each([
    ['los comentarios', memberCommentBlock],
    ['la cuenta', memberBlock],
  ] as const)(
    'con un bloqueo del panel en %s, su anuncio y su mensaje salen como ocultos',
    async (_, table) => {
      const lin = await board.person('Lin')
      const kiwi = await board.person('Kiwi')
      await board.post(lin)
      const theirs = await board.post(kiwi)
      await board.message(theirs.id, lin, 'Yo puedo el sábado')
      await db().insert(table).values({ memberId: lin.id, blockedBy: 'prueba' })

      const data = await exportAccountData(db(), lin.id, NOW)

      expect(data?.board.posts).toMatchObject([{ hidden: true }])
      expect(data?.board.messages).toMatchObject([{ hidden: true }])
    },
  )
})

describe('deleteAccountData con el tablero', () => {
  it('borra sus anuncios con su conversación y sus mensajes en los de otros', async () => {
    const lin = await board.person('Lin')
    const kiwi = await board.person('Kiwi')
    const mine = await board.post(lin)
    const theirs = await board.post(kiwi)
    await board.message(mine.id, kiwi, 'Me apunto')
    const written = await board.message(theirs.id, lin, 'Yo puedo')
    const kept = await board.message(theirs.id, kiwi, 'Genial')
    await db()
      .insert(memberPostReport)
      .values([
        { postId: theirs.id, reporterId: lin.id, reason: 'spam' },
        { postId: theirs.id, messageId: written.id, reporterId: kiwi.id, reason: 'spam' },
      ])
    await db()
      .insert(memberMute)
      .values([
        { memberId: lin.id, mutedId: kiwi.id, profileId: kiwi.profile },
        { memberId: kiwi.id, mutedId: lin.id, profileId: lin.profile },
      ])

    expect(await remove(lin)).toBe(true)

    expect(await db().select().from(memberPost).where(eq(memberPost.id, mine.id))).toEqual([])
    const counted = async (table: typeof memberPostMessage | typeof memberPostPerson) => {
      const [row] = await db().select({ n: count() }).from(table).where(eq(table.postId, mine.id))
      return row!.n
    }
    expect(await counted(memberPostMessage)).toBe(0)
    expect(await counted(memberPostPerson)).toBe(0)
    // El anuncio de la otra persona sigue, con sus mensajes y sin los de la cuenta borrada.
    const left = await db()
      .select({ id: memberPostMessage.id })
      .from(memberPostMessage)
      .where(eq(memberPostMessage.postId, theirs.id))
    expect(left).toEqual([{ id: kept.id }])
    expect(
      await db().select().from(memberPostReport).where(eq(memberPostReport.postId, theirs.id)),
    ).toEqual([])
    expect(
      await db()
        .select()
        .from(memberMute)
        .where(or(eq(memberMute.memberId, kiwi.id), eq(memberMute.mutedId, kiwi.id))),
    ).toEqual([])
  })

  it('dos cuentas que hablan en los anuncios de la otra se eliminan a la vez', async () => {
    for (let round = 0; round < 5; round++) {
      const lin = await board.person('Lin')
      const kiwi = await board.person('Kiwi')
      const [mine, theirs] = [await board.post(lin), await board.post(kiwi)]
      await board.message(mine.id, kiwi, 'Me apunto')
      await board.message(theirs.id, lin, 'Yo puedo')
      expect(await Promise.all([remove(lin), remove(kiwi)])).toEqual([true, true])
    }
  })
})

describe('las tablas del tablero', () => {
  it('un miembro reporta una sola vez el anuncio y una vez cada mensaje', async () => {
    const lin = await board.person('Lin')
    const kiwi = await board.person('Kiwi')
    const post = await board.post(kiwi)
    const message = await board.message(post.id, kiwi, 'Hola')
    const report = (messageId: string | null) =>
      db()
        .insert(memberPostReport)
        .values({ postId: post.id, messageId, reporterId: lin.id, reason: 'spam' })
    await report(null)
    await report(message.id)
    await expect(report(null)).rejects.toThrow()
    await expect(report(message.id)).rejects.toThrow()
  })

  it('un bloqueo sigue aunque desaparezca el personaje por el que se bloqueó', async () => {
    const lin = await board.person('Lin')
    const kiwi = await board.person('Kiwi')
    await db()
      .insert(memberMute)
      .values({ memberId: lin.id, mutedId: kiwi.id, profileId: kiwi.profile })
    await db().delete(memberProfile).where(eq(memberProfile.id, kiwi.profile))
    expect((await exportAccountData(db(), lin.id, NOW))?.board.blocked).toEqual([
      { name: null, createdAt: expect.any(String) },
    ])
  })
})
