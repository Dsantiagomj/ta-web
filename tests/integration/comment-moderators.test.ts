import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { canModerateComments } from '@/collections/editorial-access'
import {
  ModerationError,
  blockAs,
  moderateAs,
  unblockAs,
  pendingFor,
  queueFor,
} from '@/components/admin/comments/moderation'
import { isBarred, listModeration, lockMemberComments, reportComment } from '@/lib/comments/store'
import type { User } from '@/payload-types'

import { createComment } from './fixtures/comments'
import { createPanelUser, startPayload } from './payload'

// CMT-4 (S20.2). Moderar los comentarios es de un administrador o de una cuenta del panel con
// «Moderar comentarios»; solo un administrador da ese permiso. Se prueba sobre la base migrada,
// con cuentas del panel de verdad.
let payload: Payload
let admin: User
let editor: User
let moderator: User
const created: string[] = []
const db = () => payload.db.drizzle
let nextGuide = 800_000 + Math.floor(Math.random() * 90_000)

async function newMember() {
  const id = randomUUID()
  created.push(id)
  await db().execute(sql`
    INSERT INTO member (id, name, email) VALUES (${id}, 'Cuenta', ${`c-${id}@torrentearcano.test`})`)
  return id
}

async function newComment() {
  const memberId = await newMember()
  const { id } = await createComment(db(), { memberId, guideId: nextGuide++, body: 'Hola' }, 1_000)
  return { id, memberId }
}

beforeAll(async () => {
  payload = await startPayload()
  admin = await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
  moderator = await createPanelUser(payload, 'editor')
  await payload.update({
    collection: 'users',
    id: moderator.id,
    data: { moderateComments: true },
    overrideAccess: true,
  })
  moderator = await payload.findByID({ collection: 'users', id: moderator.id })
})

afterAll(async () => {
  for (const id of created) await db().execute(sql`DELETE FROM member WHERE id = ${id}`)
  await payload.destroy()
})

describe('el permiso «Moderar comentarios»', () => {
  it('la columna existe tras las migraciones y por defecto está apagada', async () => {
    const { rows } = await db().execute(sql`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'moderate_comments'`)
    expect(rows).toHaveLength(1)
    expect(Boolean(editor.moderateComments)).toBe(false)
  })

  it('un administrador siempre modera; un editor, solo con el permiso', () => {
    expect(canModerateComments(admin)).toBe(true)
    expect(canModerateComments(moderator)).toBe(true)
    expect(canModerateComments(editor)).toBe(false)
    expect(canModerateComments(null)).toBe(false)
    expect(canModerateComments({ role: 'editor', moderateComments: null })).toBe(false)
  })

  it('un editor no se da el permiso a sí mismo', async () => {
    const updated = await payload.update({
      collection: 'users',
      id: editor.id,
      data: { moderateComments: true },
      user: editor,
      overrideAccess: false,
    })
    expect(Boolean(updated.moderateComments)).toBe(false)
    const stored = await payload.findByID({ collection: 'users', id: editor.id })
    expect(Boolean(stored.moderateComments)).toBe(false)
  })

  it('un administrador lo da y lo quita', async () => {
    const on = await payload.update({
      collection: 'users',
      id: editor.id,
      data: { moderateComments: true },
      user: admin,
      overrideAccess: false,
    })
    expect(on.moderateComments).toBe(true)
    const off = await payload.update({
      collection: 'users',
      id: editor.id,
      data: { moderateComments: false },
      user: admin,
      overrideAccess: false,
    })
    expect(off.moderateComments).toBe(false)
  })
})

describe('las acciones del panel vuelven a comprobar el permiso', () => {
  it('un editor sin el permiso no ve la cola, no cuenta, no modera ni bloquea', async () => {
    const { id, memberId } = await newComment()
    await expect(queueFor(db(), editor, 'all')).rejects.toThrow(ModerationError)
    await expect(moderateAs(db(), editor, { commentId: id, action: 'hide' })).rejects.toMatchObject(
      { code: 'forbidden' },
    )
    await expect(blockAs(db(), editor, { memberId })).rejects.toMatchObject({
      code: 'forbidden',
    })
    await expect(unblockAs(db(), editor, { memberId })).rejects.toMatchObject({
      code: 'forbidden',
    })
    await expect(moderateAs(db(), null, { commentId: id, action: 'delete' })).rejects.toThrow(
      ModerationError,
    )
    expect(await pendingFor(db(), editor)).toBe(0)
    // Nada cambió.
    const all = await listModeration(db(), 'all', { limit: 500 })
    expect(all.find((item) => item.id === id)?.status).toBe('published')
    expect(await isBarred(db(), memberId)).toBe(false)
  })

  it('un editor con el permiso y un administrador moderan: ocultar, mostrar, dejar, borrar', async () => {
    for (const actor of [moderator, admin]) {
      const { id } = await newComment()
      const status = async () =>
        (await listModeration(db(), 'all', { limit: 500 })).find((item) => item.id === id)

      await moderateAs(db(), actor, { commentId: id, action: 'hide' })
      expect(await status()).toMatchObject({ status: 'hidden', hiddenBy: 'moderator' })
      await moderateAs(db(), actor, { commentId: id, action: 'show' })
      expect(await status()).toMatchObject({ status: 'published', hiddenBy: null })
      await moderateAs(db(), actor, { commentId: id, action: 'keep' })
      expect(await status()).toMatchObject({ status: 'published' })
      await moderateAs(db(), actor, { commentId: id, action: 'delete' })
      expect(await status()).toBeUndefined()
    }
  })

  it('moderar algo que ya no existe o con un dato inválido avisa', async () => {
    await expect(
      moderateAs(db(), admin, { commentId: randomUUID(), action: 'hide' }),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      moderateAs(db(), admin, { commentId: 'no-es-un-id', action: 'hide' }),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      moderateAs(db(), admin, { commentId: randomUUID(), action: 'explotar' as never }),
    ).rejects.toMatchObject({ code: 'invalid' })
  })

  it('bloquear oculta sus comentarios y queda a nombre de quien bloqueó', async () => {
    const { id, memberId } = await newComment()
    await blockAs(db(), moderator, { memberId })
    expect(await isBarred(db(), memberId)).toBe(true)
    const item = (await listModeration(db(), 'hidden', { limit: 500 })).find((i) => i.id === id)
    expect(item).toMatchObject({ hiddenBy: 'block', authorBlocked: true })
    const { rows } = await db().execute(
      sql`SELECT blocked_by FROM member_comment_block WHERE member_id = ${memberId}`,
    )
    expect(rows[0]).toMatchObject({ blocked_by: String(moderator.id) })
    await expect(blockAs(db(), admin, { memberId: randomUUID() })).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('con el autor bloqueado, «Volver a mostrar» se niega y el comentario sigue oculto', async () => {
    const { id, memberId } = await newComment()
    await blockAs(db(), admin, { memberId })
    await expect(moderateAs(db(), admin, { commentId: id, action: 'show' })).rejects.toMatchObject({
      code: 'blocked',
    })
    const item = (await listModeration(db(), 'all', { limit: 500 })).find((i) => i.id === id)
    expect(item).toMatchObject({ status: 'hidden', hiddenBy: 'block' })
  })

  it('un «Volver a mostrar» que llega mientras otro bloquea espera y se niega', async () => {
    const { id, memberId } = await newComment()
    await moderateAs(db(), admin, { commentId: id, action: 'hide' })
    let showing: Promise<string> | undefined
    // Un bloqueo a medias: tiene el turno del miembro y su fila aún sin confirmar.
    await db().transaction(async (tx) => {
      await lockMemberComments(tx, memberId)
      await tx.execute(
        sql`INSERT INTO member_comment_block (member_id, blocked_by) VALUES (${memberId}, 'prueba')`,
      )
      showing = moderateAs(db(), moderator, { commentId: id, action: 'show' }).then(
        () => 'shown',
        (error: ModerationError) => error.code,
      )
      await new Promise((resolve) => setTimeout(resolve, 300))
    })
    expect(await showing).toBe('blocked')
    const item = (await listModeration(db(), 'all', { limit: 500 })).find((i) => i.id === id)
    expect(item).toMatchObject({ status: 'hidden', authorBlocked: true })
  })

  it('desbloquear vuelve a mostrar lo que ocultó el bloqueo y nada más', async () => {
    const { id: kept, memberId } = await newComment()
    const { id: hidden } = await createComment(
      db(),
      { memberId, guideId: nextGuide++, body: 'Otro' },
      1_000,
    )
    await moderateAs(db(), moderator, { commentId: hidden, action: 'hide' })
    await blockAs(db(), moderator, { memberId })
    await unblockAs(db(), moderator, { memberId })

    expect(await isBarred(db(), memberId)).toBe(false)
    const all = await listModeration(db(), 'all', { limit: 500 })
    expect(all.find((i) => i.id === kept)).toMatchObject({
      status: 'published',
      hiddenBy: null,
      authorBlocked: false,
    })
    expect(all.find((i) => i.id === hidden)).toMatchObject({
      status: 'hidden',
      hiddenBy: 'moderator',
    })
    // Repetirlo no cambia nada; alguien que no existe avisa.
    await unblockAs(db(), admin, { memberId })
    await expect(unblockAs(db(), admin, { memberId: randomUUID() })).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('la cola y el número del menú cuentan lo reportado', async () => {
    const { id } = await newComment()
    const reporter = await newMember()
    await reportComment(db(), { commentId: id, reporterId: reporter, reason: 'spam' }, 2_000)
    const before = await pendingFor(db(), moderator)
    expect(before).toBeGreaterThan(0)
    const queue = await queueFor(db(), moderator, 'reported')
    expect(queue.find((item) => item.id === id)).toMatchObject({ reports: 1 })
    await moderateAs(db(), moderator, { commentId: id, action: 'keep' })
    expect(await pendingFor(db(), moderator)).toBe(before - 1)
  })
})
