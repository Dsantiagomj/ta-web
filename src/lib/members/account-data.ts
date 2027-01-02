// Los datos de una cuenta de miembro (AUTH-11): lo que se exporta y cómo se borra todo. Solo
// lo importan manejadores de ruta (account-http.ts), nunca una página ISR.
//
// La exportación es una lista de permitidos: cada consulta nombra las columnas que salen, y
// ninguna otra. Nunca salen los tokens de acceso, de refresco ni de identidad de los proveedores,
// ni el hash de la contraseña, ni el token de las sesiones: añadir una columna a una tabla no
// la publica por accidente.
import { and, asc, desc, eq, gt, inArray, or, sql } from '@payloadcms/db-postgres/drizzle'

import { boardForExport } from '@/lib/board/account'
import { commentsForExport } from '@/lib/comments/store'
import { gamesForExport } from '@/lib/games/challenge'
import { endMember } from '@/lib/live/hub'
import { savedGuidesOf } from '@/lib/saved-guides/store'
import { tradesForExport } from '@/lib/trades/account'

import { avatarOf } from './avatar'
import { signUpNotesOf } from './devices'
import { groupsForExport } from './groups'
import { retryDeadlocks } from './locks'
import {
  member,
  memberAccount,
  memberDevice,
  memberEntitlement,
  memberNote,
  memberProfile,
  memberProgress,
  memberRateLimit,
  memberSession,
  memberSupportLink,
  memberSupportPayment,
  memberVerification,
} from './schema'
import type { Drizzle } from './viewer'

/** El proveedor de Better Auth para «correo y contraseña». */
export const CREDENTIAL_PROVIDER = 'credential'

/** La versión del formato del archivo: sube si un campo cambia de sentido o desaparece. */
export const EXPORT_VERSION = 7

type Iso = string

export type AccountExport = {
  version: typeof EXPORT_VERSION
  exportedAt: Iso
  member: {
    name: string
    email: string
    emailVerified: boolean
    image: string | null
    createdAt: Iso
  }
  /** La imagen de cuenta que subió (WebP en base64), o `null` si usa la de su personaje. */
  avatar: { contentType: 'image/webp'; base64: string; updatedAt: Iso } | null
  /** Cómo entra: `credential` (correo y contraseña) o un proveedor; sin tokens ni contraseña. */
  linkedProviders: { providerId: string; accountId: string | null; linkedAt: Iso }[]
  sessions: { createdAt: Iso; expiresAt: Iso; userAgent: string | null; ipAddress: string | null }[]
  profiles: {
    id: string
    name: string
    isDefault: boolean
    breedId: number | null
    gender: string | null
    server: string | null
    level: number | null
    createdAt: Iso
    progress: { kind: string; key: string; value: unknown; at: number; removed: boolean }[]
  }[]
  /** Sus notas de los pasos (PREM-12): `step` es `guia` o el id del bloque del paso en Payload. */
  notes: { guideId: number; step: string; text: string; updatedAt: Iso }[]
  entitlements: {
    source: string
    plan: string
    status: string
    currentPeriodEnd: Iso | null
    providerRef: string | null
    createdAt: Iso
  }[]
  /** Sus donaciones en Ko-fi que dieron Premium y su código. */
  support: {
    code: string | null
    payments: {
      source: string
      ref: string
      amountCents: number | null
      currency: string | null
      /** Los días de Premium que dio; `null` en los de antes del 2027-01-02, que dieron 30. */
      days: number | null
      paidAt: Iso
    }[]
  }
  /** Sus comentarios en las guías de misión (D-16), también los ocultos. */
  comments: {
    id: string
    guideId: number
    body: string
    status: string
    createdAt: Iso
    editedAt: Iso | null
  }[]
  /** Los comentarios que reportó y por qué. */
  commentReports: { commentId: string; reason: string; createdAt: Iso }[]
  /**
   * Los navegadores desde los que se registró o entró (devices.ts): cuándo, sin los HMAC del
   * dispositivo ni de la IP, que solo sirven comparados con otros.
   */
  devices: { signedUp: boolean; firstSeenAt: Iso; lastSeenAt: Iso }[]
  /**
   * Las guías que guardó para leerlas sin conexión (PREM-14), la más reciente primero, con la
   * última vez que abrió cada una (PREM-13).
   */
  savedGuides: { guideId: number; savedAt: Iso; seenAt: Iso }[]
  /**
   * Los grupos de checklist en que está (PREM-7), con qué personaje y si es el dueño. Nada de los
   * demás miembros ni del enlace de invitación.
   */
  groups: { checklistId: number; profileId: string; owner: boolean; joinedAt: Iso }[]
  /**
   * El tablero de anuncios (C1): sus anuncios y sus mensajes, también los ocultos, en qué
   * conversaciones está y hasta cuándo las leyó, lo que reportó y a quién bloqueó (el nombre del
   * personaje que vio). Nada de lo que escribieron los demás.
   */
  board: {
    posts: {
      id: string
      profileId: string
      targetKind: string
      targetRef: string
      targetName: string
      server: string
      level: number
      needed: number
      body: string
      status: string
      hidden: boolean
      createdAt: Iso
      expiresAt: Iso
    }[]
    conversations: {
      postId: string
      profileId: string
      joinedAt: Iso | null
      leftAt: Iso | null
      lastReadAt: Iso
    }[]
    messages: { id: string; postId: string; body: string; hidden: boolean; createdAt: Iso }[]
    reports: { postId: string; messageId: string | null; reason: string; createdAt: Iso }[]
    blocked: { name: string | null; createdAt: Iso }[]
  }
  /**
   * El intercambio de almas (C2): qué personajes ofrecen sus repetidas y cuáles se guarda, sus
   * intercambios con las almas de cada ronda (`give`, las que daba él), sus mensajes y pasos, lo que
   * reportó y lo que cambió en sus contadores al confirmar. Nada que diga quién es la otra persona.
   */
  trades: {
    lists: { profileId: string; listedAt: Iso }[]
    held: { profileId: string; monsterId: number; quantity: number }[]
    trades: {
      id: string
      profileId: string
      server: string
      startedByMe: boolean
      status: string
      round: number
      confirmedAt: Iso | null
      lastReadAt: Iso | null
      createdAt: Iso
      expiresAt: Iso
      closedAt: Iso | null
      souls: { round: number; give: boolean; monsterId: number; quantity: number }[]
    }[]
    events: {
      id: string
      tradeId: string
      kind: string
      round: number
      body: string | null
      hidden: boolean
      createdAt: Iso
    }[]
    reports: { tradeId: string; eventId: string | null; reason: string; createdAt: Iso }[]
    changes: {
      tradeId: string
      profileId: string
      monsterId: number
      before: number
      after: number
      undoneAt: Iso | null
    }[]
  }
  /** Sus retos del día en «Juegos»: las rondas que contestó y los puntos que sumó. */
  games: { game: string; day: string; rounds: number; points: number }[]
}

const iso = (date: Date): Iso => date.toISOString()
const isoOrNull = (date: Date | null): Iso | null => (date ? iso(date) : null)

/** Todo lo que guardamos del miembro, o `null` si ya no existe. */
export async function exportAccountData(
  db: Drizzle,
  memberId: string,
  now: Date,
): Promise<AccountExport | null> {
  const [owner] = await db
    .select({
      name: member.name,
      email: member.email,
      emailVerified: member.emailVerified,
      image: member.image,
      createdAt: member.createdAt,
    })
    .from(member)
    .where(eq(member.id, memberId))
  if (!owner) return null

  const [accounts, sessions, profiles, entitlements, avatar] = await Promise.all([
    db
      .select({
        providerId: memberAccount.providerId,
        accountId: memberAccount.accountId,
        createdAt: memberAccount.createdAt,
      })
      .from(memberAccount)
      .where(eq(memberAccount.userId, memberId))
      .orderBy(asc(memberAccount.createdAt), asc(memberAccount.id)),
    db
      .select({
        createdAt: memberSession.createdAt,
        expiresAt: memberSession.expiresAt,
        userAgent: memberSession.userAgent,
        ipAddress: memberSession.ipAddress,
      })
      .from(memberSession)
      .where(eq(memberSession.userId, memberId))
      .orderBy(asc(memberSession.createdAt), asc(memberSession.id)),
    db
      .select({
        id: memberProfile.id,
        name: memberProfile.name,
        isDefault: memberProfile.isDefault,
        breedId: memberProfile.breedId,
        gender: memberProfile.gender,
        server: memberProfile.server,
        level: memberProfile.level,
        createdAt: memberProfile.createdAt,
      })
      .from(memberProfile)
      .where(eq(memberProfile.memberId, memberId))
      .orderBy(asc(memberProfile.createdAt), asc(memberProfile.id)),
    db
      .select({
        source: memberEntitlement.source,
        plan: memberEntitlement.plan,
        status: memberEntitlement.status,
        currentPeriodEnd: memberEntitlement.currentPeriodEnd,
        providerRef: memberEntitlement.providerRef,
        createdAt: memberEntitlement.createdAt,
      })
      .from(memberEntitlement)
      .where(eq(memberEntitlement.memberId, memberId))
      .orderBy(asc(memberEntitlement.createdAt), asc(memberEntitlement.id)),
    avatarOf(db, memberId),
  ])

  const profileIds = profiles.map((profile) => profile.id)
  const entries = profileIds.length
    ? await db
        .select({
          profileId: memberProgress.profileId,
          kind: memberProgress.kind,
          key: memberProgress.key,
          value: memberProgress.value,
          at: memberProgress.at,
          removed: memberProgress.removed,
        })
        .from(memberProgress)
        .where(inArray(memberProgress.profileId, profileIds))
        .orderBy(asc(memberProgress.kind), asc(memberProgress.key))
    : []
  const notes = await db
    .select({
      guideId: memberNote.guideId,
      step: memberNote.step,
      text: memberNote.text,
      updatedAt: memberNote.updatedAt,
    })
    .from(memberNote)
    .where(eq(memberNote.memberId, memberId))
    .orderBy(asc(memberNote.guideId), asc(memberNote.step))

  const [commented, saved, groups, board, trades, games] = await Promise.all([
    commentsForExport(db, memberId),
    savedGuidesOf(db, memberId),
    groupsForExport(db, memberId),
    boardForExport(db, memberId),
    tradesForExport(db, memberId, now),
    gamesForExport(db, memberId),
  ])
  const [supportLink] = await db
    .select()
    .from(memberSupportLink)
    .where(eq(memberSupportLink.memberId, memberId))
  const payments = await db
    .select({
      source: memberSupportPayment.source,
      ref: memberSupportPayment.ref,
      amountCents: memberSupportPayment.amountCents,
      currency: memberSupportPayment.currency,
      days: memberSupportPayment.days,
      paidAt: memberSupportPayment.paidAt,
    })
    .from(memberSupportPayment)
    .where(eq(memberSupportPayment.memberId, memberId))
    .orderBy(asc(memberSupportPayment.paidAt), asc(memberSupportPayment.id))
  const devices = await db
    .select({
      signedUp: memberDevice.signedUp,
      createdAt: memberDevice.createdAt,
      lastSeenAt: memberDevice.lastSeenAt,
    })
    .from(memberDevice)
    .where(eq(memberDevice.memberId, memberId))
    .orderBy(asc(memberDevice.createdAt))
  return {
    version: EXPORT_VERSION,
    exportedAt: iso(now),
    member: {
      name: owner.name,
      email: owner.email,
      emailVerified: owner.emailVerified,
      image: owner.image,
      createdAt: iso(owner.createdAt),
    },
    avatar: avatar
      ? {
          contentType: 'image/webp',
          base64: avatar.image.toString('base64'),
          updatedAt: iso(avatar.updatedAt),
        }
      : null,
    linkedProviders: accounts.map((account) => ({
      providerId: account.providerId,
      // En «correo y contraseña» el id de cuenta es el del propio miembro: no dice nada nuevo.
      accountId: account.providerId === CREDENTIAL_PROVIDER ? null : account.accountId,
      linkedAt: iso(account.createdAt),
    })),
    sessions: sessions.map((session) => ({
      createdAt: iso(session.createdAt),
      expiresAt: iso(session.expiresAt),
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
    })),
    profiles: profiles.map((profile) => ({
      id: profile.id,
      name: profile.name,
      isDefault: profile.isDefault,
      breedId: profile.breedId,
      gender: profile.gender,
      server: profile.server,
      level: profile.level,
      createdAt: iso(profile.createdAt),
      progress: entries
        .filter((entry) => entry.profileId === profile.id)
        .map(({ kind, key, value, at, removed }) => ({ kind, key, value, at, removed })),
    })),
    notes: notes.map((note) => ({ ...note, updatedAt: iso(note.updatedAt) })),
    entitlements: entitlements.map((entitlement) => ({
      source: entitlement.source,
      plan: entitlement.plan,
      status: entitlement.status,
      currentPeriodEnd: isoOrNull(entitlement.currentPeriodEnd),
      providerRef: entitlement.providerRef,
      createdAt: iso(entitlement.createdAt),
    })),
    support: {
      code: supportLink?.code ?? null,
      payments: payments.map((payment) => ({ ...payment, paidAt: iso(payment.paidAt) })),
    },
    comments: commented.comments.map((comment) => ({
      ...comment,
      createdAt: iso(comment.createdAt),
      editedAt: isoOrNull(comment.editedAt),
    })),
    commentReports: commented.reports.map((report) => ({
      ...report,
      createdAt: iso(report.createdAt),
    })),
    devices: devices.map((device) => ({
      signedUp: device.signedUp,
      firstSeenAt: iso(device.createdAt),
      lastSeenAt: iso(device.lastSeenAt),
    })),
    savedGuides: saved.map((row) => ({
      guideId: row.guideId,
      savedAt: iso(row.savedAt),
      seenAt: iso(row.seenAt),
    })),
    groups: groups.map((group) => ({ ...group, joinedAt: iso(group.joinedAt) })),
    board: {
      posts: board.posts.map((post) => ({
        ...post,
        createdAt: iso(post.createdAt),
        expiresAt: iso(post.expiresAt),
      })),
      conversations: board.conversations.map((row) => ({
        ...row,
        joinedAt: isoOrNull(row.joinedAt),
        leftAt: isoOrNull(row.leftAt),
        lastReadAt: iso(row.lastReadAt),
      })),
      messages: board.messages.map((row) => ({ ...row, createdAt: iso(row.createdAt) })),
      reports: board.reports.map((row) => ({ ...row, createdAt: iso(row.createdAt) })),
      blocked: board.blocked.map((row) => ({ ...row, createdAt: iso(row.createdAt) })),
    },
    trades: {
      lists: trades.lists.map((row) => ({ ...row, listedAt: iso(row.listedAt) })),
      held: trades.held,
      trades: trades.trades.map((trade) => ({
        ...trade,
        confirmedAt: isoOrNull(trade.confirmedAt),
        lastReadAt: isoOrNull(trade.lastReadAt),
        createdAt: iso(trade.createdAt),
        expiresAt: iso(trade.expiresAt),
        closedAt: isoOrNull(trade.closedAt),
      })),
      events: trades.events.map((row) => ({ ...row, createdAt: iso(row.createdAt) })),
      reports: trades.reports.map((row) => ({ ...row, createdAt: iso(row.createdAt) })),
      changes: trades.changes.map((row) => ({ ...row, undoneAt: isoOrNull(row.undoneAt) })),
    },
    games,
  }
}

/** Una sesión abierta, con solo lo que se enseña en /cuenta/privacidad: nunca su token. */
export type OpenSession = {
  id: string
  userAgent: string | null
  /** La última vez que Better Auth alargó la sesión (una vez al día de uso). */
  lastActive: Date
}

/** Las sesiones vivas del miembro, la más reciente primero. */
export async function openSessionsOf(db: Drizzle, memberId: string): Promise<OpenSession[]> {
  const rows = await db
    .select({
      id: memberSession.id,
      userAgent: memberSession.userAgent,
      lastActive: memberSession.updatedAt,
    })
    .from(memberSession)
    .where(and(eq(memberSession.userId, memberId), gt(memberSession.expiresAt, new Date())))
    .orderBy(desc(memberSession.updatedAt), asc(memberSession.id))
  return rows
}

/**
 * Si una fila de `member_verification` es de este miembro: su identificador es su correo, su
 * valor es su id (reinicio de contraseña), o su valor es un JSON (estado de OAuth) con un campo
 * `email` igual a su correo o `userId` igual a su id, a cualquier profundidad. Siempre igualdad
 * exacta, nunca «contiene».
 */
export function verificationBelongsTo(
  row: { identifier: string; value: string },
  memberId: string,
  email: string,
): boolean {
  if (row.identifier.trim().toLowerCase() === email || row.value === memberId) return true
  let parsed: unknown
  try {
    parsed = JSON.parse(row.value)
  } catch {
    return false
  }
  const visit = (node: unknown): boolean => {
    if (Array.isArray(node)) return node.some(visit)
    if (typeof node !== 'object' || node === null) return false
    return Object.entries(node).some(([key, value]) =>
      typeof value === 'string'
        ? (key === 'userId' && value === memberId) ||
          (key === 'email' && value.trim().toLowerCase() === email)
        : visit(value),
    )
  }
  return visit(parsed)
}

/**
 * Borra al miembro y todo lo suyo en una transacción: sesiones, cuentas vinculadas, perfiles,
 * progreso y derechos salen por `on delete cascade` del miembro; lo que no cuelga de él por
 * clave foránea se borra aquí: las verificaciones (por correo y por id en el valor: reinicios
 * de contraseña y estados de OAuth) y los contadores de límite que llevan su id o el HMAC de
 * su correo (`emailHash`: el de los registros apuntados por navegador, devices.ts). Repetirlo no
 * falla: sin miembro no hay nada que borrar y devuelve `false`.
 *
 * Si Postgres la cancela por un choque con otra transacción (dos cuentas que comparten grupos y se
 * eliminan a la vez, por ejemplo), se repite: eliminar la cuenta no puede quedarse a medias.
 */
export async function deleteAccountData(
  db: Drizzle,
  target: { memberId: string; email: string; rateKeys: string[]; emailHash?: string },
): Promise<boolean> {
  const removed = await retryDeadlocks(() => deleteOnce(db, target))
  endMember(target.memberId)
  return removed
}

async function deleteOnce(
  db: Drizzle,
  target: { memberId: string; email: string; rateKeys: string[]; emailHash?: string },
): Promise<boolean> {
  const email = target.email.trim().toLowerCase()
  return db.transaction(async (tx) => {
    // Antes de borrar nada, el miembro y sus personajes, en ese orden (locks.ts).
    await tx
      .select({ id: member.id })
      .from(member)
      .where(eq(member.id, target.memberId))
      .for('update')
    await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.memberId, target.memberId))
      .orderBy(memberProfile.id)
      .for('update')
    // Se acota con una coincidencia de texto amplia y se decide fila a fila con una exacta: que
    // el correo de otro miembro contenga el nuestro («johnn@x.test» contiene «n@x.test») no
    // borra su fila.
    const candidates = await tx
      .select({
        id: memberVerification.id,
        identifier: memberVerification.identifier,
        value: memberVerification.value,
      })
      .from(memberVerification)
      .where(
        or(
          sql`lower(${memberVerification.identifier}) = ${email}`,
          sql`position(${target.memberId} in ${memberVerification.value}) > 0`,
          sql`position(${email} in lower(${memberVerification.value})) > 0`,
        ),
      )
    const owned = candidates
      .filter((row) => verificationBelongsTo(row, target.memberId, email))
      .map((row) => row.id)
    if (owned.length > 0) {
      await tx.delete(memberVerification).where(inArray(memberVerification.id, owned))
    }
    if (target.rateKeys.length > 0) {
      await tx.delete(memberRateLimit).where(inArray(memberRateLimit.key, target.rateKeys))
    }
    if (target.emailHash) await tx.delete(memberRateLimit).where(signUpNotesOf(target.emailHash))
    const removed = await tx
      .delete(member)
      .where(eq(member.id, target.memberId))
      .returning({ id: member.id })
    return removed.length > 0
  })
}
