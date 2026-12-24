import { randomUUID } from 'node:crypto'

import { eq, sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  blockAs,
  moderateBoardAs,
  pendingFor,
  boardQueueFor,
} from '@/components/admin/comments/moderation'
import { listBoardModeration, moderateBoard, pendingBoardModeration } from '@/lib/board/moderation'
import { CLOSED_THREAD_MS, POST_TTL_MS } from '@/lib/board/rules'
import { report } from '@/lib/board/safety'
import { deletePost } from '@/lib/board/write'
import { deleteAccountData } from '@/lib/members/account-data'
import { memberPost, memberPostMessage } from '@/lib/members/schema'
import type { User } from '@/payload-types'

import { boardFixtures, type Person } from './fixtures/board'
import { createPanelUser, startPayload } from './payload'

// La cola del tablero en el panel (C1), sobre la base migrada: qué ve quien modera y qué pasa con
// lo que decide.
// Los avisos en vivo que manda el panel: a quién y de qué.
const tell = vi.hoisted(() => vi.fn())
vi.mock('@/lib/live/hub', async (original) => ({
  ...(await original<typeof import('@/lib/live/hub')>()),
  anyoneConnected: () => true,
  tell,
}))

const DAY = 24 * 60 * 60_000
const ON = { MEMBERS_ENABLED: '1', BOARD_ENABLED: '1' }
let payload: Payload
let moderator: User
let editor: User
const db = () => payload.db.drizzle
const board = boardFixtures(() => payload)

beforeAll(async () => {
  payload = await startPayload()
  // La primera cuenta de una base vacía nace administradora (Users.ts): que no sea la editora.
  await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
  const { id } = await createPanelUser(payload, 'editor')
  await payload.update({
    collection: 'users',
    id,
    data: { moderateComments: true },
    overrideAccess: true,
  })
  moderator = await payload.findByID({ collection: 'users', id })
})
beforeEach(() => board.cleanup())
afterAll(async () => {
  await board.cleanup()
  await payload?.destroy()
})

const say = (who: Person, postId: string, messageId?: string, reason = 'offensive' as const) =>
  report(db(), who.id, { postId, messageId, reason }, Date.now)
const queue = (tab: 'reported' | 'hidden' = 'reported') =>
  listBoardModeration(db(), tab, Date.now(), { limit: 500 })
const act = (kind: 'post' | 'message', id: string, action: 'hide' | 'show' | 'keep' | 'delete') =>
  moderateBoard(db(), { kind, id }, action, Date.now)
const postNow = async (id: string) =>
  (await db().select().from(memberPost).where(eq(memberPost.id, id)))[0]
const messageNow = async (id: string) =>
  (await db().select().from(memberPostMessage).where(eq(memberPostMessage.id, id)))[0]
const people = (...names: string[]) => Promise.all(names.map((name) => board.person(name)))

/** Una conversación de cinco mensajes con el del medio reportado. */
async function reportedMessage() {
  const [lin, kiwi] = (await people('Lin', 'Kiwi')) as [Person, Person]
  const post = await board.post(lin)
  const at = (n: number) => ({ createdAt: new Date(Date.now() - (10 - n) * 60_000) })
  const messages = []
  for (const [n, who] of [kiwi, lin, kiwi, lin, kiwi, lin].entries()) {
    messages.push(await board.message(post.id, who, `Mensaje ${n}`, at(n)))
  }
  const bad = messages[2]!
  await say(lin, post.id, bad.id)
  return { lin, kiwi, post, bad, messages }
}

describe('la cola', () => {
  it('trae lo reportado, con sus motivos, y de un mensaje solo los de alrededor', async () => {
    const { lin, kiwi, post, bad } = await reportedMessage()
    await say(kiwi, post.id)
    const items = await queue()
    expect(items).toMatchObject([
      {
        kind: 'post',
        id: post.id,
        memberId: lin.id,
        author: { name: 'Lin' },
        target: { name: 'Rey Nidas', server: 'Tal Kasha' },
        reports: 1,
        reasons: { offensive: 1 },
        hiddenBy: null,
        gone: null,
        authorBlocked: false,
        around: [],
      },
      {
        kind: 'message',
        id: bad.id,
        postId: post.id,
        memberId: kiwi.id,
        author: { name: 'Kiwi' },
        body: 'Mensaje 2',
        reports: 1,
        around: [
          { name: 'Kiwi', body: 'Mensaje 0', after: false },
          { name: 'Lin', body: 'Mensaje 1', after: false },
          { name: 'Lin', body: 'Mensaje 3', after: true },
          { name: 'Kiwi', body: 'Mensaje 4', after: true },
        ],
      },
    ])
    expect(JSON.stringify(items)).not.toContain('Mensaje 5')
    expect(JSON.stringify(items)).not.toContain('Cuenta de')
    expect(await pendingBoardModeration(db())).toBe(2)
  })

  it('lo que nadie reportó no sale en ninguna pestaña', async () => {
    const [lin, kiwi] = (await people('Lin', 'Kiwi')) as [Person, Person]
    await board.message((await board.post(lin)).id, kiwi, 'Privado')
    expect(await queue()).toEqual([])
    expect(await queue('hidden')).toEqual([])
    expect(await pendingBoardModeration(db())).toBe(0)
  })

  it('va por páginas, lo más nuevo primero, anuncios y mensajes juntos', async () => {
    const [lin, kiwi] = (await people('Lin', 'Kiwi')) as [Person, Person]
    const ids: string[] = []
    for (let n = 0; n < 3; n++) {
      const post = await board.post(lin, { createdAt: new Date(Date.now() - (n + 1) * 60_000) })
      const message = await board.message(post.id, kiwi, `M${n}`, {
        createdAt: new Date(Date.now() - (n + 1) * 60_000 + 1000),
      })
      await say(kiwi, post.id)
      await say(lin, post.id, message.id)
      ids.push(message.id, post.id)
    }
    const page = async (offset: number) =>
      (await listBoardModeration(db(), 'reported', Date.now(), { limit: 4, offset })).map(
        (item) => item.id,
      )
    expect(await page(0)).toEqual(ids.slice(0, 4))
    expect(await page(4)).toEqual(ids.slice(4))
  })
})

describe('lo que se decide', () => {
  it('ocultar, volver a mostrar y dejarlo: cada cosa sale de «Reportados»', async () => {
    const { post, bad, kiwi } = await reportedMessage()
    await say(kiwi, post.id)
    expect(await act('post', post.id, 'keep')).toBe('done')
    expect(await postNow(post.id)).toMatchObject({ hiddenBy: null })
    expect(await act('message', bad.id, 'hide')).toBe('done')
    expect(await messageNow(bad.id)).toMatchObject({ hiddenBy: 'moderator' })
    expect(await queue()).toEqual([])
    expect(await queue('hidden')).toMatchObject([{ id: bad.id, hiddenBy: 'moderator', reports: 0 }])
    expect(await act('message', bad.id, 'show')).toBe('done')
    expect(await messageNow(bad.id)).toMatchObject({ hiddenBy: null })
    expect(await queue('hidden')).toEqual([])
    // Un grupo completo que se vuelve a mostrar sigue completo.
    await db()
      .update(memberPost)
      .set({ status: 'full', hiddenBy: 'reports' })
      .where(eq(memberPost.id, post.id))
    expect(await queue()).toMatchObject([{ id: post.id, hiddenBy: 'reports' }])
    await act('post', post.id, 'show')
    expect(await postNow(post.id)).toMatchObject({ hiddenBy: null, status: 'full' })
  })

  it('borrar un mensaje deja la conversación; borrar el anuncio se la lleva', async () => {
    const { post, bad, messages } = await reportedMessage()
    expect(await act('message', bad.id, 'delete')).toBe('done')
    expect(await messageNow(bad.id)).toBeUndefined()
    expect(await postNow(post.id)).toBeDefined()
    expect(await act('post', post.id, 'delete')).toBe('post_deleted')
    expect(await postNow(post.id)).toBeUndefined()
    expect(await messageNow(messages[0]!.id)).toBeUndefined()
  })

  it('ocultar, mostrar y borrar un mensaje se dice en vivo a su gente; de un anuncio, a nadie', async () => {
    const { lin, kiwi, post, bad } = await reportedMessage()
    tell.mockClear()
    await act('message', bad.id, 'keep')
    await act('post', post.id, 'hide')
    await act('post', post.id, 'show')
    expect(tell).not.toHaveBeenCalled()
    for (const action of ['hide', 'show', 'delete'] as const) {
      tell.mockClear()
      expect(await act('message', bad.id, action)).toBe('done')
      expect(tell).toHaveBeenCalledExactlyOnceWith(expect.any(Array), {
        topic: 'tablero',
        id: post.id,
      })
      expect(new Set(tell.mock.calls[0]![0])).toEqual(new Set([lin.id, kiwi.id]))
    }
    tell.mockClear()
    await act('post', post.id, 'delete')
    expect(tell).not.toHaveBeenCalled()
  })

  it('lo que su autor borró solo se borra, y no se vuelve a publicar', async () => {
    const { lin, kiwi, post, bad } = await reportedMessage()
    await say(kiwi, post.id)
    await deletePost(db(), lin.id, post.id, Date.now)
    expect(await queue()).toMatchObject([
      { id: post.id, gone: 'deleted' },
      { id: bad.id, gone: 'deleted' },
    ])
    for (const action of ['show', 'hide', 'keep'] as const) {
      expect(await act('post', post.id, action)).toBe('missing')
      expect(await act('message', bad.id, action)).toBe('missing')
    }
    expect(await postNow(post.id)).toMatchObject({ hiddenBy: 'author' })
    // Queda el anuncio por mirar: el mensaje se va y él espera.
    expect(await act('message', bad.id, 'delete')).toBe('done')
    expect(await postNow(post.id)).toBeDefined()
    await act('post', post.id, 'delete')
    expect(await postNow(post.id)).toBeUndefined()
  })

  it('revisado lo último de un anuncio que ya no ve nadie, se borra entero', async () => {
    const { lin, post, bad } = await reportedMessage()
    await deletePost(db(), lin.id, post.id, Date.now)
    expect(await act('message', bad.id, 'delete')).toBe('post_deleted')
    expect(await postNow(post.id)).toBeUndefined()

    const old = await reportedMessage()
    await db()
      .update(memberPost)
      .set({ expiresAt: new Date(Date.now() - CLOSED_THREAD_MS - DAY) })
      .where(eq(memberPost.id, old.post.id))
    expect(await queue()).toMatchObject([{ id: old.bad.id, gone: 'expired' }])
    await act('message', old.bad.id, 'delete')
    expect(await postNow(old.post.id)).toBeUndefined()
  })

  it('«Está bien, dejarlo» sobre algo que los reportes ocultaron entre tanto pide recargar', async () => {
    const { post, bad } = await reportedMessage()
    for (const table of [memberPost, memberPostMessage]) {
      await db()
        .update(table)
        .set({ hiddenBy: 'reports' })
        .where(eq(table.id, table === memberPost ? post.id : bad.id))
    }
    expect(await act('post', post.id, 'keep')).toBe('missing')
    expect(await act('message', bad.id, 'keep')).toBe('missing')
    expect(await queue()).toMatchObject([
      { id: post.id, hiddenBy: 'reports' },
      { id: bad.id, hiddenBy: 'reports', reports: 1 },
    ])
  })

  it('caducado hace poco aún se modera', async () => {
    const [lin, kiwi] = (await people('Lin', 'Kiwi')) as [Person, Person]
    const post = await board.post(lin, { createdAt: new Date(Date.now() - POST_TTL_MS - DAY) })
    const message = await board.message(post.id, kiwi, 'Feo')
    await say(lin, post.id, message.id)
    expect(await queue()).toMatchObject([{ id: message.id, gone: null }])
    expect(await act('message', message.id, 'hide')).toBe('done')
  })

  it('tras dejarlo, solo cuentan los reportes nuevos', async () => {
    const { lin, kiwi, post, bad } = await reportedMessage()
    const [yugo] = (await people('Yugo')) as [Person]
    await say(kiwi, post.id)
    await act('post', post.id, 'keep')
    await act('message', bad.id, 'keep')
    expect(await queue()).toEqual([])
    await say(yugo, post.id)
    await board.message(post.id, yugo, 'Entro')
    await say(yugo, post.id, bad.id)
    expect(await queue()).toMatchObject([
      { id: post.id, memberId: lin.id, reports: 1 },
      { id: bad.id, reports: 1 },
    ])
  })

  it('un id inventado, o lo ya borrado, no existe', async () => {
    for (const id of ['nada', randomUUID()]) {
      expect(await act('post', id, 'delete')).toBe('missing')
      expect(await act('message', id, 'hide')).toBe('missing')
    }
  })
})

describe('a la vez', () => {
  type Tx = Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0]
  /** Empieza `hold`, lanza lo demás mientras retiene sus filas y luego lo suelta. */
  async function whileHeld<T>(hold: (tx: Tx) => Promise<unknown>, jobs: (() => Promise<T>)[]) {
    let release!: () => void
    const freed = new Promise<void>((resolve) => (release = resolve))
    let held!: () => void
    const isHeld = new Promise<void>((resolve) => (held = resolve))
    const holder = db().transaction(async (tx) => {
      await hold(tx)
      held()
      await freed
    })
    await isHeld
    const running: Promise<T>[] = []
    for (const job of jobs) {
      running.push(job())
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
    release()
    await holder
    return Promise.all(running)
  }

  it('volver a mostrar un anuncio que su autor está borrando no lo publica otra vez', async () => {
    const [lin] = (await people('Lin')) as [Person]
    const post = await board.post(lin, { hiddenBy: 'moderator' })
    const [outcome] = await whileHeld(
      (tx) => tx.update(memberPost).set({ hiddenBy: 'author' }).where(eq(memberPost.id, post.id)),
      [() => act('post', post.id, 'show')],
    )
    expect(outcome).toBe('missing')
    expect(await postNow(post.id)).toMatchObject({ hiddenBy: 'author' })
  })

  it.each(['el panel', 'su autor'])(
    '%s borra un anuncio mientras quien escribió en él elimina su cuenta: acaban los dos',
    async (who) => {
      const [lin, kiwi, yugo] = (await people('Lin', 'Kiwi', 'Yugo')) as [Person, Person, Person]
      // El borrado de la cuenta se para en este mensaje, ya con sus conversaciones retenidas.
      const elsewhere = await board.message((await board.post(yugo)).id, kiwi, 'Antes')
      const post = await board.post(lin)
      const bad = await board.message(post.id, kiwi, 'Feo')
      if (who === 'el panel') {
        await say(lin, post.id, bad.id)
        await deletePost(db(), lin.id, post.id, Date.now)
      }
      await whileHeld<unknown>(
        (tx) =>
          tx.execute(
            sql`select 1 from ${memberPostMessage} where ${memberPostMessage.id} = ${elsewhere.id} for update`,
          ),
        [
          () => deleteAccountData(db(), { memberId: kiwi.id, email: kiwi.email, rateKeys: [] }),
          () =>
            who === 'el panel'
              ? act('message', bad.id, 'delete')
              : deletePost(db(), lin.id, post.id, Date.now),
        ],
      )
      expect(await messageNow(bad.id)).toBeUndefined()
      expect(await messageNow(elsewhere.id)).toBeUndefined()
    },
    20_000,
  )
})

describe('el permiso', () => {
  it('sin él no se ve la cola ni se decide nada, aunque se llame a mano', async () => {
    const { post, bad } = await reportedMessage()
    for (const actor of [editor, null]) {
      await expect(boardQueueFor(db(), actor, 'reported')).rejects.toMatchObject({
        code: 'forbidden',
      })
      await expect(
        moderateBoardAs(db(), actor, { kind: 'message', id: bad.id, action: 'delete' }, ON),
      ).rejects.toMatchObject({ code: 'forbidden' })
      expect(await pendingFor(db(), actor, ON)).toBe(0)
    }
    expect(await messageNow(bad.id)).toBeDefined()
    expect(await postNow(post.id)).toBeDefined()
  })

  it('con él, sí; y solo lo que es una decisión', async () => {
    const { bad, kiwi } = await reportedMessage()
    expect(await boardQueueFor(db(), moderator, 'reported')).toHaveLength(1)
    for (const input of [
      { kind: 'message', id: bad.id, action: 'publicar' },
      { kind: 'cuenta', id: bad.id, action: 'delete' },
    ]) {
      await expect(moderateBoardAs(db(), moderator, input as never, ON)).rejects.toMatchObject({
        code: 'invalid',
      })
    }
    await blockAs(db(), moderator, { memberId: kiwi.id })
    expect(await queue()).toMatchObject([{ id: bad.id, authorBlocked: true }])
    await moderateBoardAs(db(), moderator, { kind: 'message', id: bad.id, action: 'delete' }, ON)
    await expect(
      moderateBoardAs(db(), moderator, { kind: 'message', id: bad.id, action: 'delete' }, ON),
    ).rejects.toMatchObject({ code: 'not_found' })
  })

  it('con el tablero apagado no se decide nada', async () => {
    const { bad } = await reportedMessage()
    await expect(
      moderateBoardAs(db(), moderator, { kind: 'message', id: bad.id, action: 'delete' }, {}),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(await messageNow(bad.id)).toBeDefined()
  })

  it('el número del menú suma el tablero solo si está encendido', async () => {
    const off = await pendingFor(db(), moderator, {})
    await reportedMessage()
    expect(await pendingFor(db(), moderator, {})).toBe(off)
    expect(await pendingFor(db(), moderator, ON)).toBe(off + 1)
  })
})
