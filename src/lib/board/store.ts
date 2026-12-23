// El tablero en la base (C1): lo que cada miembro puede ver. Solo lo importan manejadores de ruta y
// /api/me, nunca una página ISR. Las reglas de quién ve qué viven aquí, en las condiciones de las
// consultas:
// - Un anuncio lo ve cualquier cuenta mientras no caduca; caducado, solo su gente y 7 días.
// - Lo oculto (`hidden_by`) y lo de alguien bloqueado por el panel no lo ve nadie, tampoco su autor.
// - Entre dos personas con un bloqueo, en cualquier sentido, no se ve nada de la otra.
// - Los mensajes, solo quien está en la conversación (`member_post_person`).
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  min,
  ne,
  or,
  sql,
  type SQL,
} from '@payloadcms/db-postgres/drizzle'
import { alias, type PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

import { blockedByPanel } from '@/lib/comments/store'
import { breedById } from '@/lib/members/breeds'
import { headOf } from '@/lib/members/groups'
import { decodeCursor, encodeCursor, isUuid } from '@/lib/members/page-cursor'
import {
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { JOIN_TEXT } from './limits'
import { asTargets, targetKey } from './places'
import { CLOSED_THREAD_MS, type Target } from './rules'

export const POSTS_PAGE_SIZE = 20
export const MESSAGES_PAGE_SIZE = 100
/** «Los míos» no va por páginas: con lo que dura un anuncio, nadie llega a tener tantos. */
const MAX_MINE = 100
const FACES = 3

/** Alguien en el tablero: su personaje, nunca su cuenta. `id` es el del personaje. */
export type BoardPerson = {
  id: string
  name: string
  breed: string | null
  head: string | null
  /** El que dijo al publicar o al responder. */
  level: number | null
}

/** Alguien que escribió y aún no va en el grupo; `asked`, con «Quiero unirme». */
export type WaitingPerson = BoardPerson & { asked: boolean }

export type PostState = 'open' | 'full' | 'expired'

/** Un anuncio como lo ve quien mira; `mine`, `inside`, `unread` y `reported` son suyos. */
export type PostCard = {
  id: string
  target: Target & { name: string }
  author: BoardPerson
  server: string
  level: number
  needed: number
  /** Cuántas plazas quedan. */
  missing: number
  /** A quién sumó el autor. Alguien bloqueado ocupa su plaza, pero no sale, sea quien mira o el panel quien lo bloqueó. */
  joined: BoardPerson[]
  /** En un anuncio propio y abierto, quien escribió y no va en el grupo; quien lo quitó el autor, no. */
  waiting: WaitingPerson[]
  body: string
  state: PostState
  createdAt: string
  expiresAt: string
  mine: boolean
  /** Está en la conversación: es suyo o respondió. */
  inside: boolean
  unread: boolean
  /** Ya hay algún mensaje, aunque quien mira no pueda leerlo. */
  replied: boolean
  reported: boolean
}

export type ThreadMessage = {
  id: string
  author: BoardPerson
  body: string
  createdAt: string
  mine: boolean
  reported: boolean
}

export type Conversation = {
  /** Del más viejo al más nuevo. */
  messages: ThreadMessage[]
  /** El cursor de los anteriores, o `null` si no hay más. */
  before: string | null
  /** Cuándo sumó el autor a cada persona. */
  joined: { person: BoardPerson; at: string }[]
  /** Cuándo quitó a alguien, sin decir a quién. */
  left: string[]
  /** El autor quitó del grupo a quien mira: con el grupo completo, lee pero no escribe. */
  removed: boolean
  /** Quien mira pidió entrar con «Quiero unirme», aunque ese mensaje no vaya en `messages`. */
  asked: boolean
  lastReadAt: string
}

export const personColumns = {
  personId: memberProfile.id,
  personName: memberProfile.name,
  breedId: memberProfile.breedId,
  gender: memberProfile.gender,
  personLevel: memberProfile.level,
}
export const toPerson = (row: {
  personId: string
  personName: string
  personLevel: number | null
  breedId: number | null
  gender: string | null
}): BoardPerson => ({
  id: row.personId,
  name: row.personName,
  breed: breedById(row.breedId)?.name ?? null,
  head: headOf(row.breedId, row.gender),
  level: row.personLevel,
})

/** Uno de los dos bloqueó al otro. */
export const mutedWith = (viewerId: string | PgColumn, other: PgColumn): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberMute} where (${memberMute.memberId} = ${viewerId} and ${memberMute.mutedId} = ${other}) or (${memberMute.memberId} = ${other} and ${memberMute.mutedId} = ${viewerId}))`

/** El autor lo quitó del grupo y no lo ha vuelto a sumar. */
export const wasRemoved = sql<boolean>`(${memberPostPerson.leftAt} is not null and ${memberPostPerson.joinedAt} is null)`

/** De un mensaje, que quien mira pueda verlo si está en su conversación. */
const messageAllowed = (viewerId: string) =>
  and(
    isNull(memberPostMessage.hiddenBy),
    sql`not ${blockedByPanel(memberPostMessage.memberId)}`,
    sql`not ${mutedWith(viewerId, memberPostMessage.memberId)}`,
  )

const messageSeenBy = (viewerId: string) =>
  and(eq(memberPostMessage.postId, memberPost.id), messageAllowed(viewerId))

const hasMessages = (viewerId: string): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberPostMessage} where ${messageSeenBy(viewerId)})`

/** Alguien más escribió después de la última lectura de quien mira (la fila `me` de cardRows). */
const hasUnread = (viewerId: string): SQL<boolean> =>
  sql<boolean>`exists (select 1 from ${memberPostMessage} where ${messageSeenBy(viewerId)} and ${memberPostMessage.memberId} <> ${viewerId} and ${memberPostMessage.createdAt} > ${memberPostPerson.lastReadAt})`

/** Lo último que pasó en un anuncio, de lo que quien mira puede ver. */
const lastMove = (viewerId: string) =>
  sql`greatest(${memberPost.createdAt}, (select max(${memberPostMessage.createdAt}) from ${memberPostMessage} where ${messageSeenBy(viewerId)}))`

/** De un anuncio, que quien mira pueda verlo si no ha caducado. */
export const allowed = (viewerId: string) =>
  and(
    isNull(memberPost.hiddenBy),
    sql`not ${blockedByPanel(memberPost.memberId)}`,
    sql`not ${mutedWith(viewerId, memberPost.memberId)}`,
  )

/** Su conversación aún se puede leer. */
export const readable = (now: number) => gt(memberPost.expiresAt, new Date(now - CLOSED_THREAD_MS))

/** Sale en las listas: abierto y sin caducar. */
const listed = (now: number) =>
  and(eq(memberPost.status, 'open'), gt(memberPost.expiresAt, new Date(now)))

const joinMe = (viewerId: string) =>
  and(eq(memberPostPerson.postId, memberPost.id), eq(memberPostPerson.memberId, viewerId))

/** Los anuncios de estos destinos; sin ninguno, ningún anuncio. */
function aboutAny(targets: readonly Target[]): SQL {
  const byKind = new Map<string, string[]>()
  for (const { kind, ref } of targets) byKind.set(kind, [...(byKind.get(kind) ?? []), ref])
  const conditions = [...byKind].map(([kind, refs]) =>
    and(eq(memberPost.targetKind, kind), inArray(memberPost.targetRef, refs)),
  )
  return or(...conditions) ?? sql`false`
}

async function cards(
  db: Drizzle,
  viewerId: string,
  now: number,
  options: { where: SQL | undefined; orderBy: SQL[]; limit: number },
): Promise<PostCard[]> {
  const rows = await db
    .select({
      post: memberPost,
      ...personColumns,
      lastReadAt: memberPostPerson.lastReadAt,
      unread: hasUnread(viewerId),
      replied: hasMessages(viewerId),
      reported: sql<boolean>`exists (select 1 from ${memberPostReport} where ${memberPostReport.postId} = ${memberPost.id} and ${memberPostReport.messageId} is null and ${memberPostReport.reporterId} = ${viewerId})`,
    })
    .from(memberPost)
    .innerJoin(memberProfile, eq(memberProfile.id, memberPost.profileId))
    .leftJoin(memberPostPerson, joinMe(viewerId))
    .where(and(allowed(viewerId), options.where))
    .orderBy(...options.orderBy)
    .limit(options.limit)
  const stateOf = ({ expiresAt, status }: (typeof rows)[number]['post']): PostState =>
    expiresAt.getTime() <= now ? 'expired' : status === 'full' ? 'full' : 'open'
  const [joined, waiting] = await Promise.all([
    joinedOf(
      db,
      viewerId,
      rows.map((row) => row.post.id),
    ),
    waitingOf(
      db,
      viewerId,
      rows
        .filter(({ post }) => post.memberId === viewerId && stateOf(post) === 'open')
        .map((row) => row.post.id),
    ),
  ])
  return rows.map(({ post, ...row }) => {
    const group = joined.get(post.id) ?? []
    return {
      id: post.id,
      target: {
        kind: post.targetKind as Target['kind'],
        ref: post.targetRef,
        name: post.targetName,
      },
      author: toPerson(row),
      server: post.server,
      level: post.level,
      needed: post.needed,
      missing: Math.max(0, post.needed - group.length),
      joined: group.flatMap(({ person }) => person ?? []),
      waiting: waiting.get(post.id) ?? [],
      body: post.body,
      state: stateOf(post),
      createdAt: post.createdAt.toISOString(),
      expiresAt: post.expiresAt.toISOString(),
      mine: post.memberId === viewerId,
      inside: row.lastReadAt !== null,
      unread: row.unread,
      replied: row.replied,
      reported: row.reported,
    }
  })
}

/** Quién espera en cada uno de estos anuncios propios, por su primer mensaje de los que se ven. */
async function waitingOf(db: Drizzle, viewerId: string, postIds: string[]) {
  const people = new Map<string, WaitingPerson[]>()
  if (postIds.length === 0) return people
  const rows = await db
    .select({
      postId: memberPostPerson.postId,
      asked: sql<boolean>`bool_or(${memberPostMessage.body} = ${JOIN_TEXT})`,
      ...personColumns,
    })
    .from(memberPostPerson)
    .innerJoin(memberProfile, eq(memberProfile.id, memberPostPerson.profileId))
    .innerJoin(
      memberPostMessage,
      and(
        eq(memberPostMessage.postId, memberPostPerson.postId),
        eq(memberPostMessage.memberId, memberPostPerson.memberId),
        messageAllowed(viewerId),
      ),
    )
    .where(
      and(
        inArray(memberPostPerson.postId, postIds),
        ne(memberPostPerson.memberId, viewerId),
        isNull(memberPostPerson.joinedAt),
        isNull(memberPostPerson.leftAt),
      ),
    )
    .groupBy(memberPostPerson.postId, memberProfile.id)
    .orderBy(min(memberPostMessage.createdAt), asc(memberProfile.id))
  for (const { postId, asked, ...row } of rows) {
    people.set(postId, [...(people.get(postId) ?? []), { ...toPerson(row), asked }])
  }
  return people
}

/** El grupo de cada anuncio, en el orden en que se sumaron; alguien bloqueado va sin nombre. */
async function joinedOf(db: Drizzle, viewerId: string, postIds: string[]) {
  const groups = new Map<string, { person: BoardPerson | null; at: Date }[]>()
  if (postIds.length === 0) return groups
  const rows = await db
    .select({
      postId: memberPostPerson.postId,
      at: memberPostPerson.joinedAt,
      unseen: sql<boolean>`(${mutedWith(viewerId, memberPostPerson.memberId)} or ${blockedByPanel(memberPostPerson.memberId)})`,
      ...personColumns,
    })
    .from(memberPostPerson)
    .innerJoin(memberProfile, eq(memberProfile.id, memberPostPerson.profileId))
    .where(and(inArray(memberPostPerson.postId, postIds), isNotNull(memberPostPerson.joinedAt)))
    .orderBy(asc(memberPostPerson.joinedAt), asc(memberPostPerson.profileId))
  for (const row of rows) {
    const group = groups.get(row.postId) ?? []
    group.push({ person: row.unseen ? null : toPerson(row), at: row.at! })
    groups.set(row.postId, group)
  }
  return groups
}

export type PostFilter = {
  /** Solo los de estos destinos. */
  targets?: readonly Target[]
  kind?: Target['kind']
  server?: string
}

const matching = (viewerId: string, now: number, { targets, kind, server }: PostFilter) =>
  and(
    allowed(viewerId),
    listed(now),
    targets && aboutAny(targets),
    kind && eq(memberPost.targetKind, kind),
    server ? eq(memberPost.server, server) : undefined,
  )

/** Una página de anuncios abiertos, el más nuevo primero. */
export async function listPosts(
  db: Drizzle,
  viewerId: string,
  now: number,
  filter: PostFilter & { after?: { at: Date; id: string } | null },
): Promise<{ posts: PostCard[]; next: string | null }> {
  const { after } = filter
  const rows = await cards(db, viewerId, now, {
    where: and(
      matching(viewerId, now, filter),
      after
        ? or(
            lt(memberPost.createdAt, after.at),
            and(eq(memberPost.createdAt, after.at), lt(memberPost.id, after.id)),
          )
        : undefined,
    ),
    orderBy: [desc(memberPost.createdAt), desc(memberPost.id)],
    limit: POSTS_PAGE_SIZE + 1,
  })
  const posts = rows.slice(0, POSTS_PAGE_SIZE)
  const last = posts.at(-1)
  return {
    posts,
    next:
      rows.length > POSTS_PAGE_SIZE && last
        ? encodeCursor(new Date(last.createdAt), last.id)
        : null,
  }
}

/** Los destinos con algún anuncio abierto, para buscar entre ellos por su nombre. */
export async function openTargets(
  db: Drizzle,
  viewerId: string,
  now: number,
  filter: PostFilter,
): Promise<{ targetKind: string; targetRef: string; targetName: string }[]> {
  return db
    .selectDistinct({
      targetKind: memberPost.targetKind,
      targetRef: memberPost.targetRef,
      targetName: memberPost.targetName,
    })
    .from(memberPost)
    .where(matching(viewerId, now, filter))
}

/** Los anuncios de un miembro y los que respondió, por lo último que pasó en cada uno. */
export const myPosts = (db: Drizzle, viewerId: string, now: number): Promise<PostCard[]> =>
  cards(db, viewerId, now, {
    where: and(isNotNull(memberPostPerson.memberId), readable(now)),
    orderBy: [desc(lastMove(viewerId)), desc(memberPost.id)],
    limit: MAX_MINE,
  })

/** Un anuncio, o `null` si no existe para quien mira. Caducado, solo existe para su gente. */
export async function readPost(
  db: Drizzle,
  viewerId: string,
  id: string,
  now: number,
): Promise<PostCard | null> {
  if (!isUuid(id)) return null
  const [post] = await cards(db, viewerId, now, {
    where: and(
      eq(memberPost.id, id),
      readable(now),
      or(gt(memberPost.expiresAt, new Date(now)), isNotNull(memberPostPerson.memberId)),
    ),
    orderBy: [desc(memberPost.id)],
    limit: 1,
  })
  return post ?? null
}

/**
 * La conversación de un anuncio, o `null` si quien mira no está en ella. Lo último, y con `before`
 * lo anterior a ese cursor.
 */
export async function readConversation(
  db: Drizzle,
  viewerId: string,
  postId: string,
  before: string | null = null,
): Promise<Conversation | null> {
  const myAsk = and(
    eq(memberPostMessage.postId, postId),
    eq(memberPostMessage.memberId, viewerId),
    eq(memberPostMessage.body, JOIN_TEXT),
    messageAllowed(viewerId),
  )
  const [me] = await db
    .select({
      lastReadAt: memberPostPerson.lastReadAt,
      removed: wasRemoved,
      asked: sql<boolean>`exists (select 1 from ${memberPostMessage} where ${myAsk})`,
    })
    .from(memberPostPerson)
    .where(and(eq(memberPostPerson.postId, postId), eq(memberPostPerson.memberId, viewerId)))
  if (!me) return null
  const cursor = decodeCursor(before)
  const [rows, joined, left] = await Promise.all([
    db
      .select({
        id: memberPostMessage.id,
        memberId: memberPostMessage.memberId,
        body: memberPostMessage.body,
        createdAt: memberPostMessage.createdAt,
        reported: sql<boolean>`exists (select 1 from ${memberPostReport} where ${memberPostReport.messageId} = ${memberPostMessage.id} and ${memberPostReport.reporterId} = ${viewerId})`,
        ...personColumns,
      })
      .from(memberPostMessage)
      .innerJoin(
        memberPostPerson,
        and(
          eq(memberPostPerson.postId, memberPostMessage.postId),
          eq(memberPostPerson.memberId, memberPostMessage.memberId),
        ),
      )
      .innerJoin(memberProfile, eq(memberProfile.id, memberPostPerson.profileId))
      .where(
        and(
          eq(memberPostMessage.postId, postId),
          messageAllowed(viewerId),
          cursor
            ? or(
                lt(memberPostMessage.createdAt, cursor.at),
                and(
                  eq(memberPostMessage.createdAt, cursor.at),
                  lt(memberPostMessage.id, cursor.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(memberPostMessage.createdAt), desc(memberPostMessage.id))
      .limit(MESSAGES_PAGE_SIZE + 1),
    joinedOf(db, viewerId, [postId]),
    db
      .select({ at: memberPostPerson.leftAt })
      .from(memberPostPerson)
      .where(
        and(
          eq(memberPostPerson.postId, postId),
          isNotNull(memberPostPerson.leftAt),
          sql`not ${mutedWith(viewerId, memberPostPerson.memberId)}`,
          sql`not ${blockedByPanel(memberPostPerson.memberId)}`,
        ),
      )
      .orderBy(asc(memberPostPerson.leftAt)),
  ])
  const page = rows.slice(0, MESSAGES_PAGE_SIZE)
  const oldest = page.at(-1)
  return {
    messages: page.reverse().map((row) => ({
      id: row.id,
      author: toPerson(row),
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      mine: row.memberId === viewerId,
      reported: row.reported,
    })),
    before:
      rows.length > MESSAGES_PAGE_SIZE && oldest ? encodeCursor(oldest.createdAt, oldest.id) : null,
    joined: (joined.get(postId) ?? []).flatMap(({ person, at }) =>
      person ? [{ person, at: at.toISOString() }] : [],
    ),
    left: left.map(({ at }) => at!.toISOString()),
    removed: me.removed,
    asked: me.asked,
    lastReadAt: me.lastReadAt.toISOString(),
  }
}

export type PlaceSummary = {
  count: number
  /** Las cabezas de los últimos que buscan gente. */
  faces: (string | null)[]
  mine: boolean
  unread: boolean
}

/** Lo que hay en cada sitio (sus claves de destino): solo los que tienen algo. */
export async function summarize(
  db: Drizzle,
  viewerId: string,
  now: number,
  places: Record<string, string[]>,
  server: string | null,
): Promise<Record<string, PlaceSummary>> {
  const targets = asTargets(new Set(Object.values(places).flat()))
  const columns = {
    memberId: memberPost.memberId,
    kind: memberPost.targetKind,
    ref: memberPost.targetRef,
    breedId: memberProfile.breedId,
    gender: memberProfile.gender,
  }
  const [open, unread] = await Promise.all([
    db
      .select(columns)
      .from(memberPost)
      .innerJoin(memberProfile, eq(memberProfile.id, memberPost.profileId))
      .where(matching(viewerId, now, { targets, ...(server && { server }) }))
      .orderBy(desc(memberPost.createdAt), desc(memberPost.id)),
    db
      .select({ kind: memberPost.targetKind, ref: memberPost.targetRef })
      .from(memberPost)
      .innerJoin(memberPostPerson, joinMe(viewerId))
      .where(and(allowed(viewerId), readable(now), aboutAny(targets), hasUnread(viewerId))),
  ])
  const waiting = new Set(unread.map((post) => targetKey(post.kind, post.ref)))
  return Object.fromEntries(
    Object.entries(places).flatMap(([place, wanted]) => {
      const here = new Set(wanted)
      const posts = open.filter((post) => here.has(targetKey(post.kind, post.ref)))
      const hasUnreadHere = wanted.some((key) => waiting.has(key))
      if (posts.length === 0 && !hasUnreadHere) return []
      const authors = new Map(
        posts.map((post) => [post.memberId, headOf(post.breedId, post.gender)]),
      )
      const summary: PlaceSummary = {
        count: posts.length,
        faces: [...authors.values()].slice(0, FACES),
        mine: authors.has(viewerId),
        unread: hasUnreadHere,
      }
      return [[place, summary] as const]
    }),
  )
}

/** Algo que se le dice a quien mira al entrar en la web; el aviso de cada `id` sale una sola vez. */
export type LatestAdded = {
  id: string
  post: string
  target: string
  name: string
  head: string | null
}
/** Lo último que alguien le escribió y no ha leído; su `id` es el del mensaje. */
export type LatestReply = LatestAdded & { body: string }

async function latestReply(
  db: Drizzle,
  viewerId: string,
  now: number,
): Promise<LatestReply | null> {
  const author = alias(memberPostPerson, 'author')
  const [row] = await db
    .select({
      id: memberPostMessage.id,
      post: memberPost.id,
      target: memberPost.targetName,
      name: memberProfile.name,
      breedId: memberProfile.breedId,
      gender: memberProfile.gender,
      body: memberPostMessage.body,
    })
    .from(memberPost)
    .innerJoin(memberPostPerson, joinMe(viewerId))
    .innerJoin(memberPostMessage, messageSeenBy(viewerId))
    .innerJoin(
      author,
      and(eq(author.postId, memberPost.id), eq(author.memberId, memberPostMessage.memberId)),
    )
    .innerJoin(memberProfile, eq(memberProfile.id, author.profileId))
    .where(
      and(
        allowed(viewerId),
        readable(now),
        ne(memberPostMessage.memberId, viewerId),
        gt(memberPostMessage.createdAt, memberPostPerson.lastReadAt),
      ),
    )
    .orderBy(desc(memberPostMessage.createdAt), desc(memberPostMessage.id))
    .limit(1)
  if (!row) return null
  const { breedId, gender, ...reply } = row
  return { ...reply, head: headOf(breedId, gender) }
}

/** El autor lo sumó a su grupo y aún no ha abierto la conversación (la fila de joinMe). */
const addedUnseen = gt(memberPostPerson.joinedAt, memberPostPerson.lastReadAt)

/** El último grupo al que lo sumaron sin que lo haya visto, con quien lo sumó. */
async function latestAdded(
  db: Drizzle,
  viewerId: string,
  now: number,
): Promise<LatestAdded | null> {
  const [row] = await db
    .select({
      post: memberPost.id,
      target: memberPost.targetName,
      name: memberProfile.name,
      breedId: memberProfile.breedId,
      gender: memberProfile.gender,
      at: memberPostPerson.joinedAt,
    })
    .from(memberPost)
    .innerJoin(memberPostPerson, joinMe(viewerId))
    .innerJoin(memberProfile, eq(memberProfile.id, memberPost.profileId))
    .where(and(allowed(viewerId), readable(now), addedUnseen))
    .orderBy(desc(memberPostPerson.joinedAt), desc(memberPost.id))
    .limit(1)
  if (!row) return null
  const { breedId, gender, at, ...added } = row
  // Si lo quita y lo vuelve a sumar, es otro aviso.
  return { id: `${row.post}:${at!.getTime()}`, ...added, head: headOf(breedId, gender) }
}

/** Lo que falta por saber, como lo lleva /api/me. Casi nadie tiene nada: lo último solo si lo hay. */
export async function boardNews(
  db: Drizzle,
  viewerId: string,
  now: number,
): Promise<{ unread: number; latest?: LatestReply; added?: LatestAdded }> {
  const [row] = await db
    .select({
      unread: sql<number>`(count(*) filter (where ${hasUnread(viewerId)}))::int`,
      added: sql<boolean>`coalesce(bool_or(${addedUnseen}), false)`,
    })
    .from(memberPost)
    .innerJoin(memberPostPerson, joinMe(viewerId))
    .where(and(allowed(viewerId), readable(now)))
  const { unread, added: wasAdded } = row ?? { unread: 0, added: false }
  const [latest, added] = await Promise.all([
    unread > 0 ? latestReply(db, viewerId, now) : null,
    wasAdded ? latestAdded(db, viewerId, now) : null,
  ])
  return { unread, ...(latest && { latest }), ...(added && { added }) }
}

/** El servidor del personaje principal de un miembro; `null` si no lo dijo. */
export async function serverOf(db: Drizzle, memberId: string): Promise<string | null> {
  const [row] = await db
    .select({ server: memberProfile.server })
    .from(memberProfile)
    .where(and(eq(memberProfile.memberId, memberId), eq(memberProfile.isDefault, true)))
  return row?.server ?? null
}

/** El nivel de cada personaje de un miembro que ya lo dijo, por su id. */
export async function characterLevels(
  db: Drizzle,
  memberId: string,
): Promise<Record<string, number>> {
  const rows = await db
    .select({ id: memberProfile.id, level: memberProfile.level })
    .from(memberProfile)
    .where(and(eq(memberProfile.memberId, memberId), isNotNull(memberProfile.level)))
  return Object.fromEntries(rows.map((row) => [row.id, row.level!]))
}
