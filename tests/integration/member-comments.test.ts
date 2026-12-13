import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { exportAccountData } from '@/lib/members/account-data'
import { EDIT_WINDOW_MS } from '@/lib/comments/rules'
import {
  blockMember,
  commentAuthor,
  createComment,
  deleteOwnComment,
  editComment,
  isBlocked,
  listGuideComments,
  listModeration,
  moderateComment,
  pendingModeration,
  reportComment,
} from '@/lib/comments/store'

import { startPayload } from './payload'

// D-16 (S20). Los comentarios viven en tablas de miembros (Drizzle), así que el acceso se
// prueba aquí, sobre la base migrada: quién ve qué, la ventana de edición, el auto-ocultado con
// tres reportes, el bloqueo y lo que hace el panel.
let payload: Payload
const db = () => payload.db.drizzle
const created: string[] = []
// Una guía por prueba: los comentarios no tienen clave ajena a `quest_guides`.
let nextGuide = 900_000 + Math.floor(Math.random() * 90_000)
const guide = () => nextGuide++

async function newMember(profile?: { name: string; breedId: number; gender: 'm' | 'f' }) {
  const id = randomUUID()
  created.push(id)
  await db().execute(sql`
    INSERT INTO member (id, name, email) VALUES (${id}, 'Cuenta', ${`c-${id}@torrentearcano.test`})`)
  if (profile) {
    await db().execute(sql`
      INSERT INTO member_profile (member_id, name, is_default, breed_id, gender)
      VALUES (${id}, ${profile.name}, true, ${profile.breedId}, ${profile.gender})`)
  }
  return id
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  for (const id of created) await db().execute(sql`DELETE FROM member WHERE id = ${id}`)
  await payload.destroy()
})

describe('autor', () => {
  it('firma con su personaje y la cabeza de su clase', async () => {
    const id = await newMember({ name: 'Lirelle', breedId: 12, gender: 'f' })

    expect(await commentAuthor(db(), id)).toEqual({
      name: 'Lirelle',
      head: '/img/game/cabezas/pandawa-mujer.webp',
    })
  })

  it('sin personaje, con el nombre de la cuenta y sin cabeza', async () => {
    const id = await newMember()

    expect(await commentAuthor(db(), id)).toEqual({ name: 'Cuenta', head: null })
  })
})

describe('la guía', () => {
  it('lista los publicados del más nuevo al más viejo, con autor y marcas del lector', async () => {
    const g = guide()
    const a = await newMember({ name: 'Kerrigal', breedId: 3, gender: 'm' })
    const me = await newMember({ name: 'Lirelle', breedId: 12, gender: 'f' })
    const old = await createComment(db(), { memberId: a, guideId: g, body: 'Viejo' }, 1_000)
    const mine = await createComment(db(), { memberId: me, guideId: g, body: 'Mío' }, 2_000)
    await reportComment(db(), { commentId: old.id, reporterId: me, reason: 'spam' }, 1)

    const page = await listGuideComments(db(), g, { viewerId: me, now: 2_000 + 60_000 })

    expect(page.next).toBeNull()
    expect(page.comments.map((c) => c.body)).toEqual(['Mío', 'Viejo'])
    expect(page.comments[0]).toMatchObject({
      id: mine.id,
      author: { name: 'Lirelle', head: '/img/game/cabezas/pandawa-mujer.webp' },
      mine: true,
      editable: true,
      reported: false,
      editedAt: null,
    })
    expect(page.comments[1]).toMatchObject({ mine: false, editable: false, reported: true })
    expect(page.comments[0]?.createdAt).toBe(new Date(2_000).toISOString())
  })

  it('sin lector, nada es suyo; los ocultos no salen; pagina con el cursor', async () => {
    const g = guide()
    const a = await newMember()
    for (let i = 1; i <= 3; i++) {
      await createComment(db(), { memberId: a, guideId: g, body: `c${i}` }, i * 1_000)
    }
    const hidden = await createComment(db(), { memberId: a, guideId: g, body: 'oculto' }, 9_000)
    await moderateComment(db(), hidden.id, 'hide', 10_000)

    const first = await listGuideComments(db(), g, { limit: 2, now: 20_000 })
    expect(first.comments.map((c) => [c.body, c.mine])).toEqual([
      ['c3', false],
      ['c2', false],
    ])
    expect(first.next).not.toBeNull()
    const second = await listGuideComments(db(), g, { limit: 2, before: first.next, now: 20_000 })
    expect(second.comments.map((c) => c.body)).toEqual(['c1'])
    expect(second.next).toBeNull()
  })

  it('un cursor que no se entiende se trata como el principio', async () => {
    const g = guide()
    const a = await newMember()
    await createComment(db(), { memberId: a, guideId: g, body: 'uno' }, 1_000)

    const page = await listGuideComments(db(), g, { before: 'basura', now: 2_000 })

    expect(page.comments.map((c) => c.body)).toEqual(['uno'])
  })
})

describe('editar y borrar (S20.4)', () => {
  it('el autor edita dentro de los 15 minutos y queda «Editado»; después, no', async () => {
    const a = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: guide(), body: 'Antes' }, 0)

    expect(await editComment(db(), { commentId: c.id, memberId: a, body: 'Después' }, 60_000)).toBe(
      'ok',
    )
    expect(
      await editComment(db(), { commentId: c.id, memberId: a, body: 'Tarde' }, EDIT_WINDOW_MS),
    ).toBe('too_late')
    const [row] = (
      await db().execute(sql`SELECT body, edited_at FROM member_comment WHERE id = ${c.id}`)
    ).rows as { body: string; edited_at: Date }[]
    expect(row?.body).toBe('Después')
    expect(new Date(row!.edited_at).getTime()).toBe(60_000)
  })

  it('nadie edita ni borra el comentario de otro', async () => {
    const a = await newMember()
    const b = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: guide(), body: 'De A' }, 0)

    expect(await editComment(db(), { commentId: c.id, memberId: b, body: 'X' }, 1)).toBe(
      'not_found',
    )
    expect(await deleteOwnComment(db(), { commentId: c.id, memberId: b })).toBe(false)
    expect(await deleteOwnComment(db(), { commentId: c.id, memberId: a })).toBe(true)
    expect(await deleteOwnComment(db(), { commentId: c.id, memberId: a })).toBe(false)
  })

  it('un comentario oculto no se edita', async () => {
    const a = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: guide(), body: 'Oculto' }, 0)
    await moderateComment(db(), c.id, 'hide', 1)

    expect(await editComment(db(), { commentId: c.id, memberId: a, body: 'X' }, 2)).toBe(
      'not_found',
    )
  })
})

describe('reportes (S20.1)', () => {
  it('un reporte por persona; el propio no se reporta; con 3 se oculta solo', async () => {
    const g = guide()
    const author = await newMember()
    const [r1, r2, r3] = [await newMember(), await newMember(), await newMember()]
    const c = await createComment(db(), { memberId: author, guideId: g, body: 'Malo' }, 0)

    expect(
      await reportComment(db(), { commentId: c.id, reporterId: author, reason: 'spam' }, 1),
    ).toBe('own')
    expect(await reportComment(db(), { commentId: c.id, reporterId: r1, reason: 'spam' }, 1)).toBe(
      'ok',
    )
    expect(await reportComment(db(), { commentId: c.id, reporterId: r1, reason: 'other' }, 1)).toBe(
      'already',
    )
    await reportComment(db(), { commentId: c.id, reporterId: r2, reason: 'offensive' }, 1)
    expect((await listGuideComments(db(), g, { now: 1 })).comments).toHaveLength(1)

    await reportComment(db(), { commentId: c.id, reporterId: r3, reason: 'offensive' }, 1)

    expect((await listGuideComments(db(), g, { now: 1 })).comments).toHaveLength(0)
    const [item] = (await listModeration(db(), 'reported')).filter((i) => i.id === c.id)
    expect(item).toMatchObject({
      status: 'hidden',
      hiddenBy: 'reports',
      reports: 3,
      reasons: { spam: 1, offensive: 2 },
    })
  })

  it('reportar uno que no existe o está oculto da not_found', async () => {
    const a = await newMember()
    const r = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: guide(), body: 'x' }, 0)
    await moderateComment(db(), c.id, 'hide', 1)

    expect(await reportComment(db(), { commentId: c.id, reporterId: r, reason: 'spam' }, 1)).toBe(
      'not_found',
    )
    expect(
      await reportComment(db(), { commentId: randomUUID(), reporterId: r, reason: 'spam' }, 1),
    ).toBe('not_found')
  })
})

describe('panel (S20.7)', () => {
  it('«Está bien, dejarlo» descarta los reportes: sale de Reportados y vuelven a contar desde cero', async () => {
    const author = await newMember()
    const [r1, r2, r3] = [await newMember(), await newMember(), await newMember()]
    const c = await createComment(db(), { memberId: author, guideId: guide(), body: 'Dudoso' }, 0)
    await reportComment(db(), { commentId: c.id, reporterId: r1, reason: 'other' }, 1)
    await reportComment(db(), { commentId: c.id, reporterId: r2, reason: 'other' }, 1)

    expect(await moderateComment(db(), c.id, 'keep', 5_000)).toBe('done')

    expect((await listModeration(db(), 'reported')).some((i) => i.id === c.id)).toBe(false)
    await reportComment(db(), { commentId: c.id, reporterId: r3, reason: 'spam' }, 6_000)
    const [item] = (await listModeration(db(), 'reported')).filter((i) => i.id === c.id)
    expect(item).toMatchObject({ status: 'published', reports: 1, reasons: { spam: 1 } })
  })

  it('ocultar, volver a mostrar y borrar', async () => {
    const g = guide()
    const a = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: g, body: 'x' }, 0)

    await moderateComment(db(), c.id, 'hide', 1)
    expect((await listModeration(db(), 'hidden')).find((i) => i.id === c.id)).toMatchObject({
      hiddenBy: 'moderator',
    })
    await moderateComment(db(), c.id, 'show', 2)
    expect((await listGuideComments(db(), g, { now: 3 })).comments).toHaveLength(1)
    expect(await moderateComment(db(), c.id, 'delete', 4)).toBe('done')
    expect((await listModeration(db(), 'all')).some((i) => i.id === c.id)).toBe(false)
    expect(await moderateComment(db(), c.id, 'hide', 5)).toBe('missing')
  })

  it('bloquear oculta todo lo del miembro y le impide comentar', async () => {
    const g = guide()
    const a = await newMember()
    await createComment(db(), { memberId: a, guideId: g, body: 'uno' }, 0)
    await createComment(db(), { memberId: a, guideId: g, body: 'dos' }, 1)

    await blockMember(db(), a, 'panel-1')
    await blockMember(db(), a, 'panel-1')

    expect(await isBlocked(db(), a)).toBe(true)
    expect((await listGuideComments(db(), g, { now: 2 })).comments).toHaveLength(0)
    const hidden = (await listModeration(db(), 'hidden')).filter((i) => i.memberId === a)
    expect(hidden.map((i) => i.hiddenBy)).toEqual(['block', 'block'])
  })

  it('el aviso del menú cuenta los reportados que nadie ha mirado', async () => {
    const before = await pendingModeration(db())
    const a = await newMember()
    const r = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: guide(), body: 'x' }, 0)
    await reportComment(db(), { commentId: c.id, reporterId: r, reason: 'spam' }, 1)

    expect(await pendingModeration(db())).toBe(before + 1)
    await moderateComment(db(), c.id, 'keep', 2)
    expect(await pendingModeration(db())).toBe(before)
  })
})

describe('la cuenta (AUTH-11)', () => {
  it('la exportación lleva los comentarios del miembro y el borrado se los lleva', async () => {
    const g = guide()
    const a = await newMember()
    const r = await newMember()
    const c = await createComment(db(), { memberId: a, guideId: g, body: 'Exportado' }, 0)
    await reportComment(db(), { commentId: c.id, reporterId: r, reason: 'spam' }, 1)

    const data = await exportAccountData(db(), a, new Date(0))
    expect(data?.comments).toEqual([
      expect.objectContaining({ guideId: g, body: 'Exportado', status: 'published' }),
    ])
    const reporter = await exportAccountData(db(), r, new Date(0))
    expect(reporter?.commentReports).toEqual([
      expect.objectContaining({ commentId: c.id, reason: 'spam' }),
    ])

    await db().execute(sql`DELETE FROM member WHERE id = ${a}`)
    const left = await db().execute(sql`SELECT 1 FROM member_comment WHERE id = ${c.id}`)
    expect(left.rows).toHaveLength(0)
  })
})
