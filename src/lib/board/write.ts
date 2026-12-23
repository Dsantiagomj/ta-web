// Lo que un miembro cambia en el tablero (C1). Cada escritura es una transacción con el mismo
// orden de cerrojos, para que ninguna espere a otra que la espera a ella (members/locks.ts):
//   1. la cuenta (`holdMember`): borrarla espera, o esto encuentra que ya no está;
//   2. el turno de la cuenta (`lockMemberComments`), el mismo del bloqueo del panel: sus anuncios
//      se cuentan de uno en uno, y nada suyo sale mientras la bloquean;
//   3. el anuncio (`for update`): dos respuestas a la vez van en fila.
// La hora se lee con los cerrojos ya puestos: quien esperó no escribe en un anuncio que caducó
// mientras tanto.
import {
  and,
  count,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from '@payloadcms/db-postgres/drizzle'

import { blockedByPanel, countsSince, isBlocked, lockMemberComments } from '@/lib/comments/store'
import { takeLimit } from '@/lib/members/account-http'
import { MemberGoneError } from '@/lib/members/gone'
import { premiumOf } from '@/lib/members/groups'
import { holdMember } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import {
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'
import { isServer } from '@/lib/members/servers'
import type { Drizzle } from '@/lib/members/viewer'

import {
  BOARD_LIMITS,
  CLOSED_THREAD_MS,
  MAX_NEEDED,
  MAX_OPEN_POSTS,
  POST_TTL_MS,
  REPORTED_WAIT_MS,
  postPhase,
  type Target,
} from './rules'
import { allowed, mutedWith, readable, wasRemoved } from './store'

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]
type Clock = () => number

/** Por qué no se pudo. `http.ts` les pone su código de respuesta. */
export type Refusal =
  | 'not_found'
  | 'blocked'
  | 'premium_required'
  | 'character_required'
  /** Ya escribe en esa conversación con otro de sus personajes. */
  | 'character_fixed'
  | 'server_required'
  | 'level_required'
  | 'too_many_open'
  | 'already_posted'
  | 'closed'
  | 'full'
  | 'publish_limit'
  | 'message_limit'

/** Lo que salió: el id del anuncio, o por qué no se pudo. */
export type Outcome = { ok: true; id: string } | { ok: false; error: Refusal; id?: string }

const no = (error: Refusal, id?: string): Outcome => ({ ok: false, error, ...(id && { id }) })
const done = (id: string): Outcome => ({ ok: true, id })

/** La cuenta y su turno (los cerrojos 1 y 2); `false` si el panel la bloqueó. */
async function takeTurn(tx: Tx, memberId: string): Promise<boolean> {
  if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
  await lockMemberComments(tx, memberId)
  return !(await isBlocked(tx, memberId))
}

/** El personaje con el que se escribe: suyo y con clase; sin decir cuál, el principal. */
async function characterOf(tx: Tx, memberId: string, profileId: string | undefined) {
  if (profileId !== undefined && !isUuid(profileId)) return null
  const [profile] = await tx
    .select()
    .from(memberProfile)
    .where(
      and(
        eq(memberProfile.memberId, memberId),
        profileId ? eq(memberProfile.id, profileId) : eq(memberProfile.isDefault, true),
        isNotNull(memberProfile.breedId),
      ),
    )
  return profile ?? null
}

/**
 * El nivel dicho en el tablero se queda con el personaje: se pide una vez y se puede corregir.
 * También en uno de solo lectura (sin Premium, los que no son el primero): con él se responde, y
 * el nivel no es progreso.
 */
async function keepLevel(tx: Tx, profileId: string, level: number | undefined) {
  if (level === undefined) return
  await tx.update(memberProfile).set({ level }).where(eq(memberProfile.id, profileId))
}

/**
 * Por qué no puede tener a la vista otro anuncio, o `null` si puede. `reopened` es uno suyo que
 * vuelve; completo, no ocupa sitio entre los abiertos.
 */
async function crowded(
  tx: Tx,
  memberId: string,
  wanted: Target & { server: string },
  now: number,
  reopened?: { id: string; full: boolean },
): Promise<Outcome | null> {
  const posts = await tx
    .select({
      id: memberPost.id,
      status: memberPost.status,
      kind: memberPost.targetKind,
      ref: memberPost.targetRef,
      server: memberPost.server,
    })
    .from(memberPost)
    .where(
      and(
        eq(memberPost.memberId, memberId),
        isNull(memberPost.hiddenBy),
        gt(memberPost.expiresAt, new Date(now)),
      ),
    )
  const others = posts.filter((post) => post.id !== reopened?.id)
  const same = others.find(
    (post) => post.kind === wanted.kind && post.ref === wanted.ref && post.server === wanted.server,
  )
  if (same) return no('already_posted', same.id)
  if (reopened?.full) return null
  return others.filter((post) => post.status === 'open').length >= MAX_OPEN_POSTS
    ? no('too_many_open')
    : null
}

export type NewPost = {
  profileId?: string
  target: Target
  /** El nombre del destino hoy: es lo que queda si un día desaparece. */
  targetName: string
  level?: number
  needed: number
  body: string
}

/** Publica un anuncio. Solo con Premium, y con un personaje que diga su servidor. */
export function createPost(
  db: Drizzle,
  memberId: string,
  post: NewPost,
  clock: Clock,
): Promise<Outcome> {
  return db.transaction(async (tx) => {
    if (!(await takeTurn(tx, memberId))) return no('blocked')
    const now = clock()
    if (!(await premiumOf(tx, memberId, new Date(now)))) return no('premium_required')
    const profile = await characterOf(tx, memberId, post.profileId)
    if (!profile) return no('character_required')
    const { server } = profile
    if (!isServer(server)) return no('server_required')
    const level = post.level ?? profile.level
    if (level === null) return no('level_required')
    const refused = await crowded(tx, memberId, { ...post.target, server }, now)
    if (refused) return refused
    // Lo último: lo que no se publicó no gasta de los de hoy.
    if (!(await takeLimit(tx, `board-publish:${memberId}`, BOARD_LIMITS.publish, now))) {
      return no('publish_limit')
    }
    await keepLevel(tx, profile.id, post.level)
    const [created] = await tx
      .insert(memberPost)
      .values({
        memberId,
        profileId: profile.id,
        targetKind: post.target.kind,
        targetRef: post.target.ref,
        targetName: post.targetName,
        server,
        level,
        needed: post.needed,
        body: post.body,
        createdAt: new Date(now),
        expiresAt: new Date(now + POST_TTL_MS),
      })
      .returning({ id: memberPost.id })
    await tx.insert(memberPostPerson).values({
      postId: created!.id,
      memberId,
      profileId: profile.id,
      lastReadAt: new Date(now),
    })
    return done(created!.id)
  })
}

/** Cuántos sumó el autor. */
async function joinedCount(tx: Tx, postId: string): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(memberPostPerson)
    .where(and(eq(memberPostPerson.postId, postId), isNotNull(memberPostPerson.joinedAt)))
  return row?.n ?? 0
}

export type PostChange =
  | { action: 'renew' | 'full' | 'reopen' }
  /** Suma al grupo a alguien que respondió, o lo quita, por el id de su personaje. */
  | { action: 'join' | 'remove'; personId: string }

/**
 * El cerrojo de un anuncio, solo. Quién puede verlo se pregunta después, en otra consulta: la que
 * espera al cerrojo no ve un bloqueo que se guardó mientras esperaba.
 */
export const lockPost = (tx: Tx, postId: string) =>
  tx.select({ id: memberPost.id }).from(memberPost).where(eq(memberPost.id, postId)).for('update')

/** El anuncio propio, con su cerrojo; `null` si no es suyo, está oculto o ya no lo lee nadie. */
async function lockOwnPost(tx: Tx, memberId: string, postId: string, clock: Clock) {
  const [post] = await tx
    .select()
    .from(memberPost)
    .where(
      and(
        eq(memberPost.id, postId),
        eq(memberPost.memberId, memberId),
        isNull(memberPost.hiddenBy),
      ),
    )
    .for('update')
  const now = clock()
  const phase = post && postPhase(post.expiresAt, now)
  return post && phase && phase !== 'gone' ? { post, phase, now } : null
}

/** El autor renueva su anuncio, lo da por completo, lo vuelve a abrir, y suma o quita a alguien. */
export function changePost(
  db: Drizzle,
  memberId: string,
  postId: string,
  change: PostChange,
  clock: Clock,
): Promise<Outcome> {
  if (!isUuid(postId)) return Promise.resolve(no('not_found'))
  return db.transaction(async (tx) => {
    if (!(await takeTurn(tx, memberId))) return no('blocked')
    const mine = await lockOwnPost(tx, memberId, postId, clock)
    if (!mine) return no('not_found')
    const { post, phase, now } = mine
    const target = { kind: post.targetKind as Target['kind'], ref: post.targetRef }
    const room = (full: boolean) =>
      crowded(tx, memberId, { ...target, server: post.server }, now, { id: post.id, full })
    const save = async (set: Partial<typeof memberPost.$inferInsert>) => {
      await tx.update(memberPost).set(set).where(eq(memberPost.id, post.id))
      return done(post.id)
    }

    // Lo único que se puede con un anuncio caducado, y lo único que pide Premium.
    if (change.action === 'renew') {
      if (!(await premiumOf(tx, memberId, new Date(now)))) return no('premium_required')
      const refused = phase === 'live' ? null : await room(post.status === 'full')
      return refused ?? save({ expiresAt: new Date(now + POST_TTL_MS) })
    }
    if (phase === 'closed') return no('closed')
    if (change.action === 'full') return save({ status: 'full' })

    const joined = await joinedCount(tx, post.id)
    if (!('personId' in change)) {
      // Volver a abrir. Con todas las plazas ocupadas se abre una más, si cabe en un grupo.
      const needed = Math.max(post.needed, joined + 1)
      if (needed > MAX_NEEDED) return no('full')
      if (post.status === 'open') return done(post.id)
      return (await room(false)) ?? save({ status: 'open', needed })
    }

    if (!isUuid(change.personId)) return no('not_found')
    const [person] = await tx
      .select({ memberId: memberPostPerson.memberId, joinedAt: memberPostPerson.joinedAt })
      .from(memberPostPerson)
      .where(
        and(
          eq(memberPostPerson.postId, post.id),
          eq(memberPostPerson.profileId, change.personId),
          sql`not ${mutedWith(memberId, memberPostPerson.memberId)}`,
          sql`not ${blockedByPanel(memberPostPerson.memberId)}`,
        ),
      )
    if (!person || person.memberId === memberId) return no('not_found')
    const joining = change.action === 'join'
    if (Boolean(person.joinedAt) === joining) return done(post.id)
    if (joining && joined >= post.needed) return no('full')
    const changed = await tx
      .update(memberPostPerson)
      .set(joining ? { joinedAt: new Date(now) } : { joinedAt: null, leftAt: new Date(now) })
      .where(
        and(eq(memberPostPerson.postId, post.id), eq(memberPostPerson.memberId, person.memberId)),
      )
      .returning({ memberId: memberPostPerson.memberId })
    // Borró su cuenta entre medias.
    if (changed.length === 0) return no('not_found')
    // Quitar a alguien de un grupo completo no lo abre: eso lo decide su autor.
    return joining && joined + 1 === post.needed ? save({ status: 'full' }) : done(post.id)
  })
}

export type NewMessage = { profileId?: string; level?: number; body: string }

/**
 * Escribe en la conversación de un anuncio. La primera vez es responder: entra en la conversación
 * con el personaje que elija, que pasa a decir su nivel. A un anuncio completo ya no entra nadie,
 * pero quienes están siguen hablando, menos quien el autor quitó del grupo; caducado, está cerrado
 * para todos.
 */
export function sendMessage(
  db: Drizzle,
  memberId: string,
  postId: string,
  message: NewMessage,
  clock: Clock,
): Promise<Outcome> {
  if (!isUuid(postId)) return Promise.resolve(no('not_found'))
  return db.transaction(async (tx) => {
    if (!(await takeTurn(tx, memberId))) return no('blocked')
    await lockPost(tx, postId)
    const [post] = await tx
      .select({ id: memberPost.id, status: memberPost.status, expiresAt: memberPost.expiresAt })
      .from(memberPost)
      .where(and(eq(memberPost.id, postId), allowed(memberId)))
    const now = clock()
    const phase = post && postPhase(post.expiresAt, now)
    if (!post || !phase || phase === 'gone') return no('not_found')
    const [me] = await tx
      .select({ profileId: memberPostPerson.profileId, removed: wasRemoved })
      .from(memberPostPerson)
      .where(and(eq(memberPostPerson.postId, post.id), eq(memberPostPerson.memberId, memberId)))
    // Caducado, para quien no estaba ya no existe (store.ts, `readPost`).
    if (phase === 'closed') return no(me ? 'closed' : 'not_found')
    let profileId = me?.profileId
    if (profileId && message.profileId !== undefined && message.profileId !== profileId) {
      return no('character_fixed')
    }
    if (post.status === 'full' && (!me || me.removed)) return no('full')
    if (!profileId) {
      const profile = await characterOf(tx, memberId, message.profileId)
      if (!profile) return no('character_required')
      if ((message.level ?? profile.level) === null) return no('level_required')
      profileId = profile.id
    }
    if (!(await takeLimit(tx, `board-messages:${memberId}`, BOARD_LIMITS.message, now))) {
      return no('message_limit')
    }
    await keepLevel(tx, profileId, message.level)
    const at = new Date(now)
    if (!me) {
      await tx
        .insert(memberPostPerson)
        .values({ postId: post.id, memberId, profileId, lastReadAt: at })
    }
    await tx
      .insert(memberPostMessage)
      .values({ postId: post.id, memberId, body: message.body, createdAt: at })
    return done(post.id)
  })
}

/**
 * Marca la conversación como leída hasta un momento: el del último mensaje que se vio, para que
 * lo que llegó entre leer y marcar siga sin leer. Nunca vuelve atrás ni pasa de ahora. Una que ya
 * no puede leer responde como una inventada (`false`).
 */
export async function markRead(
  db: Drizzle,
  memberId: string,
  postId: string,
  until: number,
  now: number,
): Promise<boolean> {
  if (!isUuid(postId)) return false
  const at = new Date(Math.min(until, now))
  const changed = await db
    .update(memberPostPerson)
    .set({ lastReadAt: sql`greatest(${memberPostPerson.lastReadAt}, ${at}::timestamptz)` })
    .where(
      and(
        eq(memberPostPerson.postId, postId),
        eq(memberPostPerson.memberId, memberId),
        sql`exists (select 1 from ${memberPost} where ${and(
          eq(memberPost.id, memberPostPerson.postId),
          allowed(memberId),
          readable(now),
        )})`,
      ),
    )
    .returning({ postId: memberPostPerson.postId })
  return changed.length > 0
}

/** Un reporte del anuncio, o de un mensaje, que el panel no ha mirado. */
const unseenPostReport = sql`exists (select 1 from ${memberPostReport} where ${memberPostReport.postId} = ${memberPost.id} and ${memberPostReport.messageId} is null and ${countsSince(memberPostReport.createdAt, memberPost.reportsClearedAt)})`
const unseenMessageReport = sql`exists (select 1 from ${memberPostReport} where ${memberPostReport.messageId} = ${memberPostMessage.id} and ${countsSince(memberPostReport.createdAt, memberPostMessage.reportsClearedAt)})`

/** Lo que espera a que el panel lo mire: con un reporte, u oculto por los reportes. */
export const postAwaits = sql`(${memberPost.hiddenBy} is not distinct from 'reports' or ${unseenPostReport})`
export const messageAwaits = sql`(${memberPostMessage.hiddenBy} is not distinct from 'reports' or ${unseenMessageReport})`

/** El anuncio, o algún mensaje suyo, espera a que el panel lo mire. */
export const awaitsReview = sql`(${postAwaits} or exists (select 1 from ${memberPostMessage} where ${memberPostMessage.postId} = ${memberPost.id} and ${messageAwaits}))`

/**
 * El autor borra su anuncio, con la conversación. Si algo de él espera revisión no se lleva la
 * prueba: deja de existir para todos y se borra al revisarlo, o por tiempo (`sweep`).
 */
export function deletePost(
  db: Drizzle,
  memberId: string,
  postId: string,
  clock: Clock,
): Promise<Outcome> {
  if (!isUuid(postId)) return Promise.resolve(no('not_found'))
  return db.transaction(async (tx) => {
    await takeTurn(tx, memberId)
    const mine = await lockOwnPost(tx, memberId, postId, clock)
    if (!mine) return no('not_found')
    const removed = await tx
      .delete(memberPost)
      .where(and(eq(memberPost.id, postId), sql`not ${awaitsReview}`))
      .returning({ id: memberPost.id })
    if (removed.length === 0) {
      await tx.update(memberPost).set({ hiddenBy: 'author' }).where(eq(memberPost.id, postId))
    }
    return done(postId)
  })
}

const SWEEP_BATCH = 200

/**
 * Borra lo que ya no lee nadie: 7 días después de caducar o, si espera una revisión, como mucho
 * 30 más. En tandas y sin esperar a filas que otro tiene ocupadas.
 */
export async function sweep(db: Drizzle, now: number): Promise<number> {
  const gone = now - CLOSED_THREAD_MS
  const old = db
    .select({ id: memberPost.id })
    .from(memberPost)
    .where(
      and(
        lte(memberPost.expiresAt, new Date(gone)),
        or(lte(memberPost.expiresAt, new Date(gone - REPORTED_WAIT_MS)), sql`not ${awaitsReview}`),
      ),
    )
    .orderBy(memberPost.expiresAt)
    .limit(SWEEP_BATCH)
    .for('update', { skipLocked: true })
  const removed = await db
    .delete(memberPost)
    .where(inArray(memberPost.id, old))
    .returning({ id: memberPost.id })
  return removed.length
}
