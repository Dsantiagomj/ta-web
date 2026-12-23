import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { adoptCharacterNotes } from '@/lib/members/notes'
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
// `member_note` sin tocar lo viejo, y `adoptCharacterNotes` hace lo mismo antes de cada lectura con
// lo que escriba la versión anterior de la web durante un despliegue o tras una vuelta atrás.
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

const ways = {
  'la migración': async () => void (await payload.db.drizzle.execute(NOTES_TO_ACCOUNT)),
  'la lectura': async (id: string) => adoptCharacterNotes(payload.db.drizzle, id),
}

describe.each(Object.entries(ways))('notas del personaje a la cuenta: %s', (_, run) => {
  it('un personaje: sus notas, tal cual', async () => {
    const who = await accountWith([
      [
        { step: STEP_A, text: 'Ojo con el fuego', minute: 1 },
        { step: 'guia', text: 'Hacerla de noche', minute: 2 },
      ],
    ])
    await run(who.id)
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
    await run(who.id)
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
    await run(who.id)
    expect(await accountNotes(who.id)).toEqual({
      [`${GUIDE}:${STEP_A}`]: 'nueva\n\nde en medio\n\nvieja',
    })
  })

  it('choque igual: queda una', async () => {
    const who = await accountWith([
      [{ step: STEP_A, text: 'igual', minute: 1 }],
      [{ step: STEP_A, text: 'igual', minute: 2 }],
    ])
    await run(who.id)
    expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'igual' })
  })

  it('juntas pasan de 500 caracteres: se guardan enteras', async () => {
    const [long, longer] = ['a'.repeat(500), '😀'.repeat(500)]
    const who = await accountWith([
      [{ step: STEP_A, text: long, minute: 2 }],
      [{ step: STEP_A, text: longer, minute: 1 }],
    ])
    await run(who.id)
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
    await run(who.id)
    expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'de antes' })
  })

  it('correrla dos veces no duplica, y lo viejo sigue como estaba', async () => {
    const who = await accountWith([
      [{ step: STEP_A, text: 'uno', minute: 1 }],
      [{ step: STEP_A, text: 'dos', minute: 2 }],
    ])
    const before = await oldNotes(who.profiles)
    await run(who.id)
    await run(who.id)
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
  await ways['la migración']()
  expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'de la cuenta' })
})

describe('lo que la versión anterior escribe después de la migración', () => {
  const rewrite = (profileId: string, text: string, minute: number) =>
    payload.db.drizzle
      .insert(memberStepNote)
      .values({ profileId, guideId: GUIDE, step: STEP_A, text, updatedAt: at(minute) })
      .onConflictDoUpdate({
        target: [memberStepNote.profileId, memberStepNote.guideId, memberStepNote.step],
        set: { text, updatedAt: at(minute) },
      })
  const read = async (id: string) => {
    await adoptCharacterNotes(payload.db.drizzle, id)
    return (await accountNotes(id))[`${GUIDE}:${STEP_A}`]
  }
  const two = () =>
    accountWith([
      [{ step: STEP_A, text: 'uno', minute: 1 }],
      [{ step: STEP_A, text: 'dos', minute: 2 }],
    ])

  it('va delante, y nada de lo que había se pierde', async () => {
    const who = await two()
    await ways['la migración']()
    await rewrite(who.profiles[0]!, 'uno, cambiada', 9)
    expect(await read(who.id)).toBe('uno, cambiada\n\ndos\n\nuno')
    expect(await read(who.id)).toBe('uno, cambiada\n\ndos\n\nuno')
  })

  it('con el reloj de la anterior atrasado, también se recoge', async () => {
    const who = await two()
    await ways['la migración']()
    await rewrite(who.profiles[0]!, 'con el reloj atrasado', -5)
    expect(await read(who.id)).toBe('con el reloj atrasado\n\ndos\n\nuno')
  })

  it('borrado un personaje, su texto sigue aunque el otro cambie el suyo', async () => {
    const who = await two()
    await ways['la migración']()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.id, who.profiles[1]!))
    await rewrite(who.profiles[0]!, 'uno, retocada', 9)
    expect(await read(who.id)).toContain('dos')
  })

  it('un personaje creado después de la nota no la reemplaza', async () => {
    const who = await accountWith([[{ step: STEP_A, text: 'importante', minute: 1 }], []])
    await ways['la migración']()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.id, who.profiles[0]!))
    await rewrite(who.profiles[1]!, 'otra cosa', 9)
    expect(await read(who.id)).toBe('otra cosa\n\nimportante')
  })

  it('muchas lecturas y escrituras a la vez terminan, sin repetir ni perder textos', async () => {
    const who = await two()
    await Promise.all(
      Array.from({ length: 12 }, (_, turn) =>
        turn % 3 ? read(who.id) : rewrite(who.profiles[turn % 2]!, `cambio ${turn}`, 10 + turn),
      ),
    )
    const texts = (await read(who.id))!.split('\n\n')
    const last = (await oldNotes(who.profiles)).map((row) => row.text)
    expect(texts).toEqual(expect.arrayContaining(last))
    expect(new Set(texts).size).toBe(texts.length)
  })
})

it('borrar un personaje no borra las notas de la cuenta; borrar la cuenta, sí', async () => {
  const who = await accountWith([[{ step: STEP_A, text: 'queda', minute: 1 }], []])
  const db = payload.db.drizzle
  await adoptCharacterNotes(db, who.id)
  await db.delete(memberProfile).where(eq(memberProfile.id, who.profiles[0]!))
  await adoptCharacterNotes(db, who.id)
  expect(await accountNotes(who.id)).toEqual({ [`${GUIDE}:${STEP_A}`]: 'queda' })
  await db.delete(member).where(eq(member.id, who.id))
  expect(await accountNotes(who.id)).toEqual({})
})
