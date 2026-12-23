import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  member,
  memberEntitlement,
  memberNote,
  memberProfile,
  memberStepNote,
} from '@/lib/members/schema'
import { NOTES_TO_ACCOUNT } from '@/migrations/20261223_024321_member_note'

import { startPayload } from './payload'

// Las notas pasan del personaje a la cuenta (PREM-12): la migración copia `member_step_note` en
// `member_note` sin tocar lo viejo.
const GUIDE = 7
const STEP_A = '6740a1b2c3d4e5f6a7b8c9d0'
const STEP_B = '6740a1b2c3d4e5f6a7b8c9d1'
const at = (minute: number) => new Date(1_800_000_000_000 + minute * 60_000)

let payload: Payload
const created: string[] = []

/** Un miembro con sus personajes y las notas viejas de cada uno. */
async function accountWith(
  characters: { step: string; text: string; minute: number; guide?: number }[][],
) {
  const db = payload.db.drizzle
  const id = randomUUID()
  created.push(id)
  await db
    .insert(member)
    .values({ id, name: 'Aventurera', email: `nota-${id}@torrentearcano.test` })
  const profiles: string[] = []
  for (const [index, notes] of characters.entries()) {
    const [profile] = await db
      .insert(memberProfile)
      .values({ memberId: id, name: `Personaje ${index}`, isDefault: index === 0 })
      .returning({ id: memberProfile.id })
    profiles.push(profile!.id)
    for (const { step, text, minute, guide = GUIDE } of notes) {
      await db
        .insert(memberStepNote)
        .values({ profileId: profile!.id, guideId: guide, step, text, updatedAt: at(minute) })
    }
  }
  return { id, profiles }
}

const accountNotes = async (id: string) =>
  Object.fromEntries(
    (await payload.db.drizzle.select().from(memberNote).where(eq(memberNote.memberId, id))).map(
      (row) => [`${row.guideId}:${row.step}`, row.text],
    ),
  )
const oldNotes = (profiles: string[]) =>
  payload.db.drizzle
    .select()
    .from(memberStepNote)
    .where(inArray(memberStepNote.profileId, profiles))
    .orderBy(memberStepNote.profileId, memberStepNote.guideId, memberStepNote.step)

beforeAll(async () => {
  payload = await startPayload()
})
afterAll(async () => {
  if (created.length) await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  await payload.destroy()
})

const migrate = () => payload.db.drizzle.execute(NOTES_TO_ACCOUNT)

describe('notas del personaje a la cuenta', () => {
  it('con la tabla vieja vacía no crea nada', async () => {
    const db = payload.db.drizzle
    await db
      .transaction(async (tx) => {
        await tx.delete(memberStepNote)
        await tx.delete(memberNote)
        await tx.execute(NOTES_TO_ACCOUNT)
        expect(await tx.select().from(memberNote)).toEqual([])
        tx.rollback()
      })
      .catch((error: Error) => {
        if (error.name !== 'TransactionRollbackError' && !/rollback/i.test(error.message))
          throw error
      })
  })

  it('un personaje: sus notas, tal cual', async () => {
    const who = await accountWith([
      [
        { step: STEP_A, text: 'Ojo con el fuego', minute: 1 },
        { step: 'guia', text: 'Hacerla de noche', minute: 2 },
      ],
    ])
    await migrate()
    expect(await accountNotes(who.id)).toEqual({
      [`${GUIDE}:${STEP_A}`]: 'Ojo con el fuego',
      [`${GUIDE}:guia`]: 'Hacerla de noche',
    })
  })

  it('varios sin choque: las de todos, cada una en su paso y su guía', async () => {
    const who = await accountWith([
      [{ step: STEP_A, text: 'del primero', minute: 1 }],
      [
        { step: STEP_B, text: 'del segundo', minute: 2 },
        { step: STEP_A, text: 'otra guía', minute: 3, guide: 8 },
      ],
    ])
    await migrate()
    expect(await accountNotes(who.id)).toEqual({
      [`${GUIDE}:${STEP_A}`]: 'del primero',
      [`${GUIDE}:${STEP_B}`]: 'del segundo',
      [`8:${STEP_A}`]: 'otra guía',
    })
  })

  it('choque distinto: una sola nota, la más reciente primero', async () => {
    const who = await accountWith([
      [{ step: STEP_A, text: 'vieja', minute: 1 }],
      [{ step: STEP_A, text: 'nueva', minute: 9 }],
      [{ step: STEP_A, text: 'de en medio', minute: 5 }],
    ])
    await migrate()
    expect(await accountNotes(who.id)).toEqual({
      [`${GUIDE}:${STEP_A}`]: 'nueva\n\nde en medio\n\nvieja',
    })
  })

  it('choque igual: queda una', async () => {
    const who = await accountWith([
      [{ step: STEP_A, text: 'igual', minute: 1 }],
      [{ step: STEP_A, text: 'igual', minute: 2 }],
    ])
    await migrate()
    expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'igual' })
  })

  it('juntas pasan de 500 caracteres: se guardan enteras', async () => {
    const [long, longer] = ['a'.repeat(500), '😀'.repeat(500)]
    const who = await accountWith([
      [{ step: STEP_A, text: long, minute: 2 }],
      [{ step: STEP_A, text: longer, minute: 1 }],
    ])
    await migrate()
    expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: `${long}\n\n${longer}` })
  })

  it('con el Premium terminado o sin él, también pasan', async () => {
    const who = await accountWith([[{ step: STEP_A, text: 'de antes', minute: 1 }]])
    await payload.db.drizzle.insert(memberEntitlement).values({
      memberId: who.id,
      source: 'manual',
      plan: 'beta',
      status: 'revoked',
    })
    await migrate()
    expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'de antes' })
  })

  it('correrla dos veces no duplica, y lo viejo sigue como estaba', async () => {
    const who = await accountWith([
      [{ step: STEP_A, text: 'uno', minute: 1 }],
      [{ step: STEP_A, text: 'dos', minute: 2 }],
    ])
    const before = await oldNotes(who.profiles)
    await migrate()
    await migrate()
    expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'dos\n\nuno' })
    expect(await oldNotes(who.profiles)).toEqual(before)
  })
})

it('la migración no pisa una nota que la cuenta ya tenga', async () => {
  const who = await accountWith([[{ step: STEP_A, text: 'vieja', minute: 1 }]])
  await payload.db.drizzle.insert(memberNote).values({
    memberId: who.id,
    guideId: GUIDE,
    step: STEP_A,
    text: 'de la cuenta',
    updatedAt: at(0),
  })
  await migrate()
  expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'de la cuenta' })
})

it('borrar un personaje no borra las notas de la cuenta; borrar la cuenta, sí', async () => {
  const who = await accountWith([[{ step: STEP_A, text: 'queda', minute: 1 }], []])
  const db = payload.db.drizzle
  await migrate()
  await db.delete(memberProfile).where(eq(memberProfile.id, who.profiles[0]!))
  expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'queda' })
  await db.delete(member).where(eq(member.id, who.id))
  expect(await accountNotes(who.id)).toEqual({})
})
