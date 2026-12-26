import { randomUUID } from 'node:crypto'

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { member, memberNote, memberProfile } from '@/lib/members/schema'
import { down, up } from '@/migrations/20261226_165241_quitar_member_step_note'

import { startPayload } from './payload'

// La tabla de notas por personaje se borra (PREM-12). Antes de borrarla se pasan a la cuenta las
// que la versión anterior escribió después de copiarlas; el resto ya se copió, o su dueño la borró.
const GUIDE = 7
const STEP = '6740a1b2c3d4e5f6a7b8c9d0'

type Tx = Parameters<Parameters<Payload['db']['drizzle']['transaction']>[0]>[0]
type OldNote = { text: string; minute: number; step?: string }

let payload: Payload
/** Cuándo corrió la copia de las notas a la cuenta. */
let copiedAt: number
const created: string[] = []

const at = (minute: number) => new Date(copiedAt + minute * 60_000)

beforeAll(async () => {
  payload = await startPayload()
  const { rows } = await payload.db.drizzle.execute(sql`
    SELECT "created_at" FROM "payload_migrations" WHERE "name" = '20261223_024321_member_note'`)
  copiedAt = new Date(rows[0]!.created_at as string).getTime()
})
afterAll(async () => {
  if (created.length) await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  await payload.destroy()
})

/** Con la tabla vieja de vuelta, corre la migración y devuelve las notas de la cuenta. Deshace todo. */
async function notesAfter(characters: OldNote[][], account?: { text: string; minute: number }) {
  let result: Record<string, string> = {}
  const undo = new Error('deshacer')
  await payload.db.drizzle
    .transaction(async (tx: Tx) => {
      await down({ db: tx, payload } as unknown as MigrateDownArgs)
      const id = randomUUID()
      await tx.insert(member).values({ id, name: 'Aventurera', email: `${id}@torrentearcano.test` })
      for (const [index, notes] of characters.entries()) {
        const [profile] = await tx
          .insert(memberProfile)
          .values({ memberId: id, name: `Personaje ${index}`, isDefault: index === 0 })
          .returning({ id: memberProfile.id })
        for (const { step = STEP, text, minute } of notes)
          await tx.execute(sql`
            INSERT INTO "member_step_note" ("profile_id", "guide_id", "step", "text", "updated_at")
            VALUES (${profile!.id}, ${GUIDE}, ${step}, ${text}, ${at(minute).toISOString()})`)
      }
      if (account)
        await tx.insert(memberNote).values({
          memberId: id,
          guideId: GUIDE,
          step: STEP,
          text: account.text,
          updatedAt: at(account.minute),
        })
      await up({ db: tx, payload } as unknown as MigrateUpArgs)
      const left = await tx.execute(sql`SELECT to_regclass('public.member_step_note') AS "table"`)
      expect(left.rows).toEqual([{ table: null }])
      const rows = await tx.select().from(memberNote).where(eq(memberNote.memberId, id))
      result = Object.fromEntries(rows.map((row) => [row.step, row.text]))
      throw undo
    })
    .catch((error: unknown) => {
      if (error !== undo) throw error
    })
  return result
}

describe('borrar member_step_note', () => {
  it('una nota de antes de la copia no vuelve: su dueño la pudo borrar', async () => {
    expect(await notesAfter([[{ text: 'borrada', minute: -5 }]])).toEqual({})
  })

  it('una nota escrita después de la copia pasa a la cuenta', async () => {
    expect(await notesAfter([[{ text: 'tarde', minute: 5 }]])).toEqual({ [STEP]: 'tarde' })
  })

  it('se junta con la que la cuenta ya tenía, la más reciente primero', async () => {
    const late: OldNote[][] = [[{ text: 'tarde', minute: 5 }]]
    expect(await notesAfter(late, { text: 'copiada', minute: -5 })).toEqual({
      [STEP]: 'tarde\n\ncopiada',
    })
    expect(await notesAfter(late, { text: 'nueva', minute: 9 })).toEqual({
      [STEP]: 'nueva\n\ntarde',
    })
  })

  it('no repite un texto que la cuenta ya tiene', async () => {
    const late: OldNote[][] = [[{ text: 'igual', minute: 5 }]]
    expect(await notesAfter(late, { text: 'otra\n\nigual', minute: 9 })).toEqual({
      [STEP]: 'otra\n\nigual',
    })
  })

  it('un texto que solo aparece dentro de otra palabra no cuenta como repetido', async () => {
    const late: OldNote[][] = [[{ text: 'uno', minute: 5 }]]
    expect(await notesAfter(late, { text: 'ninguno', minute: 9 })).toEqual({
      [STEP]: 'ninguno\n\nuno',
    })
  })

  it('las escritas justo antes de registrar la copia también pasan', async () => {
    expect(await notesAfter([[{ text: 'justa', minute: -0.5 }]])).toEqual({ [STEP]: 'justa' })
  })

  it('las de varios personajes en el mismo paso quedan en una, sin repetir', async () => {
    expect(
      await notesAfter([
        [
          { text: 'uno', minute: 1 },
          { text: 'de la guía', minute: 1, step: 'guia' },
        ],
        [{ text: 'dos', minute: 2 }],
        [{ text: 'uno', minute: 3 }],
      ]),
    ).toEqual({ [STEP]: 'uno\n\ndos', guia: 'de la guía' })
  })
})

it('borrar un personaje no borra las notas de la cuenta; borrar la cuenta, sí', async () => {
  const db = payload.db.drizzle
  const id = randomUUID()
  created.push(id)
  await db.insert(member).values({ id, name: 'Aventurera', email: `${id}@torrentearcano.test` })
  await db.insert(memberProfile).values([
    { memberId: id, name: 'Uno', isDefault: true },
    { memberId: id, name: 'Dos', isDefault: false },
  ])
  await db.insert(memberNote).values({ memberId: id, guideId: GUIDE, step: STEP, text: 'queda' })
  const texts = async () =>
    (await db.select().from(memberNote).where(eq(memberNote.memberId, id))).map((row) => row.text)
  await db.delete(memberProfile).where(eq(memberProfile.memberId, id))
  expect(await texts()).toEqual(['queda'])
  await db.delete(member).where(eq(member.id, id))
  expect(await texts()).toEqual([])
})
