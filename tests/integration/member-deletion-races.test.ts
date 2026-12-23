import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { blockMember, unblockMember } from '@/lib/comments/store'
import {
  accountCodeIdentifier,
  newAccountCode,
  retirePreviousCodes,
  saveAccountCode,
} from '@/lib/members/account-code'
import { deleteAccountData } from '@/lib/members/account-data'
import { MemberGoneError } from '@/lib/members/gone'
import { joinGroup } from '@/lib/members/groups'
import { ensureDefaultProfile } from '@/lib/members/profiles'
import {
  member,
  memberCommentBlock,
  memberEntitlement,
  memberGroup,
  memberSession,
  memberVerification,
} from '@/lib/members/schema'
import { trimFreeSessions } from '@/lib/members/session-limit'

import { untilSomeoneWaits } from './fixtures/locks'
import { startPayload } from './payload'

// Eliminar la cuenta termina siempre, haga lo que haga a la vez otra petición con ella. Quien
// escribe algo de un miembro lo bloquea antes que a lo suyo, el mismo orden del borrado; al revés,
// cada uno esperaría al otro y Postgres cancelaría uno (40P01).
const DAY = 86_400_000

let payload: Payload
const created: string[] = []
const db = () => payload.db.drizzle

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  if (created.length > 0) await db().delete(member).where(inArray(member.id, created))
  await payload.destroy()
})

async function newMember() {
  const id = randomUUID()
  const email = `choque-${id}@torrentearcano.test`
  await db().insert(member).values({ id, email, name: 'Aventurera', emailVerified: true })
  created.push(id)
  return { id, email, profileId: (await ensureDefaultProfile(id, db())).id }
}
type Member = Awaited<ReturnType<typeof newMember>>

const session = (memberId: string, createdAt: Date) => ({
  id: randomUUID(),
  token: randomUUID(),
  userId: memberId,
  createdAt,
  updatedAt: createdAt,
  expiresAt: new Date(Date.now() + DAY),
})

const remove = (who: Member) =>
  deleteAccountData(db(), { memberId: who.id, email: who.email, rateKeys: [] })

const left = (who: Member) => db().select().from(member).where(eq(member.id, who.id))

/** `other` empieza con el miembro ya bloqueado por el borrado, que termina con ella esperando. */
async function duringDeletion<T>(who: Member, other: () => Promise<T>): Promise<T | Error> {
  let answer!: Promise<T | Error>
  await db().transaction(async (tx) => {
    await tx.select().from(member).where(eq(member.id, who.id)).for('update')
    answer = other().catch((error: Error) => error)
    await untilSomeoneWaits(tx)
    await tx.delete(member).where(eq(member.id, who.id))
  })
  return answer
}

describe('eliminar la cuenta mientras otra petición escribe', () => {
  it('entrar a un grupo: el borrado termina y la entrada responde que ya no hay cuenta', async () => {
    const owner = await newMember()
    await db()
      .insert(memberEntitlement)
      .values({
        memberId: owner.id,
        source: 'manual',
        plan: 'premium',
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + DAY),
      })
    const code = randomUUID().slice(0, 12)
    await db()
      .insert(memberGroup)
      .values({
        ownerMemberId: owner.id,
        ownerProfileId: owner.profileId,
        checklistId: 1,
        inviteCode: code,
        inviteExpiresAt: new Date(Date.now() + DAY),
      })
    const me = await newMember()
    const result = await duringDeletion(me, () =>
      joinGroup(db(), { code, memberId: me.id, profileId: me.profileId }, new Date()),
    )
    expect(result).toBeInstanceOf(MemberGoneError)
    expect(await left(me)).toEqual([])
  })

  it('entrar con más sesiones de las que caben: el borrado termina y no hay nada que recortar', async () => {
    const me = await newMember()
    const now = new Date()
    const sessions = [3, 2, 1].map((n) => session(me.id, new Date(now.getTime() - n * 1000)))
    await db().insert(memberSession).values(sessions)
    const result = await duringDeletion(me, () =>
      trimFreeSessions(db(), { memberId: me.id, currentId: sessions[2]!.id, limit: 1, now }),
    )
    expect(result).toBe(0)
    expect(await left(me)).toEqual([])
  })

  it('desbloquear sus comentarios desde el panel: espera al borrado y no falla', async () => {
    const me = await newMember()
    await blockMember(db(), me.id, 'panel')
    expect(await duringDeletion(me, () => unblockMember(db(), me.id))).toBeUndefined()
    expect(await left(me)).toEqual([])
    expect(
      await db().select().from(memberCommentBlock).where(eq(memberCommentBlock.memberId, me.id)),
    ).toEqual([])
  })

  it('pedir otro código: los dos terminan y el código no queda', async () => {
    const me = await newMember()
    const target = { memberId: me.id, action: 'delete', secret: 'secreto' } as const
    const identifier = accountCodeIdentifier(target.action, me.id)
    const now = Date.now()
    await saveAccountCode(db(), target, newAccountCode(), now)
    const mine = eq(memberVerification.identifier, identifier)
    let both!: Promise<[boolean, boolean]>
    await db().transaction(async (tx) => {
      // Retiene el código viejo: quien lo cambia por otro ya bloqueó al miembro, y el borrado lo
      // espera.
      await tx.select().from(memberVerification).where(mine).for('update')
      const fresh = await saveAccountCode(db(), target, newAccountCode(), now)
      const saved = retirePreviousCodes(db(), target, fresh!)
      await untilSomeoneWaits(tx)
      both = Promise.all([saved, remove(me)])
      both.catch(() => {})
      await untilSomeoneWaits(tx, 2)
    })
    expect(await both).toEqual([true, true])
    expect(await left(me)).toEqual([])
    expect(await db().select().from(memberVerification).where(mine)).toEqual([])
  })
})

it('si aun así Postgres cancela el borrado por un choque, se repite y termina', async () => {
  const me = await newMember()
  const open = session(me.id, new Date())
  await db().insert(memberSession).values(open)
  let deleted!: Promise<boolean>
  await db().transaction(async (tx) => {
    // El orden contrario al del borrado: primero lo suyo y después el miembro. Postgres cancela a
    // quien esperaba desde antes, que es el borrado.
    await tx.select().from(memberSession).where(eq(memberSession.id, open.id)).for('update')
    deleted = remove(me)
    deleted.catch(() => {})
    await untilSomeoneWaits(tx)
    await tx.select().from(member).where(eq(member.id, me.id)).for('key share')
  })
  expect(await deleted).toBe(true)
  expect(await left(me)).toEqual([])
})
