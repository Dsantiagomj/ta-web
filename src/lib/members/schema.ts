// Tablas de las cuentas de miembros (Better Auth). Viven fuera de las colecciones de
// Payload, con prefijo `member` para no chocar con `users` (las cuentas del panel). Las
// claves de cada tabla son los nombres de campo de Better Auth; las columnas van en
// snake_case. Payload las recibe en `afterSchemaInit` (ver `withMemberTables`), así que el
// push de desarrollo y `pnpm migrate:create` las conocen y no proponen borrarlas.
import { sql } from '@payloadcms/db-postgres/drizzle'
import {
  bigint,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from '@payloadcms/db-postgres/drizzle/pg-core'

import type { TradeSide, TradeStatus } from '@/lib/trades/rules'

import { ENTITLEMENT_SOURCES, ENTITLEMENT_STATUSES } from './entitlements'

const moment = (name: string) => timestamp(name, { withTimezone: true, precision: 3 })

/** Bytes crudos (`bytea`): la imagen de la cuenta, ya reducida a un WebP pequeño. */
const bytes = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' })

export const member = pgTable('member', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: moment('created_at').notNull().defaultNow(),
  updatedAt: moment('updated_at').notNull().defaultNow(),
})

export const memberSession = pgTable(
  'member_session',
  {
    id: text('id').primaryKey(),
    expiresAt: moment('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: moment('created_at').notNull().defaultNow(),
    updatedAt: moment('updated_at').notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
  },
  (table) => [index('member_session_user_id_idx').on(table.userId)],
)

export const memberAccount = pgTable(
  'member_account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: moment('access_token_expires_at'),
    refreshTokenExpiresAt: moment('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: moment('created_at').notNull().defaultNow(),
    updatedAt: moment('updated_at').notNull().defaultNow(),
  },
  (table) => [index('member_account_user_id_idx').on(table.userId)],
)

export const memberVerification = pgTable(
  'member_verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: moment('expires_at').notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
    updatedAt: moment('updated_at').notNull().defaultNow(),
  },
  (table) => [index('member_verification_identifier_idx').on(table.identifier)],
)

// El modelo `rateLimit` de Better Auth con `rateLimit.storage: 'database'` (AUTH-3 lo
// enciende): una fila por clave (ruta + IP o correo), con el contador y el último intento.
export const memberRateLimit = pgTable('member_rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})

/**
 * Qué guarda cada entrada de progreso; la clave es un id de DofusDB o el UUID de un paso.
 * `planner` es lo del planificador de Dofus (src/lib/planner/entries.ts); lo añade a la base la
 * migración 20261223_053947_member_planner_kind. Uno nuevo lleva la suya.
 */
export const MEMBER_PROGRESS_KINDS = [
  'quest',
  'step',
  'prereq',
  'owned',
  'soul',
  'planner',
] as const
export const memberProgressKind = pgEnum('member_progress_kind', MEMBER_PROGRESS_KINDS)

// PROG-2. El progreso es por perfil: el miembro crea su personaje al entrar por primera vez
// (/cuenta/bienvenida) y, si guarda progreso antes, `ensureDefaultProfile` le crea uno vacío.
// D-14 solo sube el límite de perfiles. `breed_id` es la clase (el id de raza de DofusDB),
// `gender` el sexo (`m` o `f`) y `server` el slug del servidor (servers.ts); sin clase, el
// personaje aún no está creado.
export const memberProfile = pgTable(
  'member_profile',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    breedId: integer('breed_id'),
    gender: text('gender'),
    server: text('server'),
    // De 1 a 200. Lo pide el tablero de anuncios la primera vez que se publica o se responde con el
    // personaje (src/lib/board/write.ts); hasta entonces, nulo.
    level: integer('level'),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('member_profile_member_id_idx').on(table.memberId),
    // A lo sumo un perfil por defecto por miembro.
    uniqueIndex('member_profile_one_default_idx')
      .on(table.memberId)
      .where(sql`${table.isDefault}`),
  ],
)

// Una fila por (perfil, tipo, clave). `at` son ms de la última escritura, `removed` es la
// marca de borrado (el cliente nunca borra la clave, ver Members and progress).
export const memberProgress = pgTable(
  'member_progress',
  {
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    kind: memberProgressKind('kind').notNull(),
    key: text('key').notNull(),
    value: jsonb('value').notNull(),
    at: bigint('at', { mode: 'number' }).notNull(),
    removed: boolean('removed').notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.profileId, table.kind, table.key] }),
    // PROG-4: GET /api/progress?since= lee las entradas de un perfil con `at` mayor.
    index('member_progress_profile_at_idx').on(table.profileId, table.at),
    // C2: las almas repetidas de un personaje (src/lib/trades/store.ts). Solo ellas llevan `n`. En
    // este orden: por alma primero, buscar gente tardaba cuatro veces más.
    index('member_progress_repeated_soul_idx')
      .on(table.profileId, table.key)
      .where(sql`${table.kind} = 'soul' and not ${table.removed} and ${table.value} ? 'n'`),
  ],
)

export const memberEntitlementSource = pgEnum('member_entitlement_source', ENTITLEMENT_SOURCES)
export const memberEntitlementStatus = pgEnum('member_entitlement_status', ENTITLEMENT_STATUSES)

// ENT-1. Una fila por concesión o suscripción; `isPremium` (entitlements.ts) decide con ellas.
// `provider_ref` es el id de la suscripción en el proveedor: nulo en una concesión manual.
// Nada actualiza `updated_at` solo: quien cambia la fila lo pone.
export const memberEntitlement = pgTable(
  'member_entitlement',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    source: memberEntitlementSource('source').notNull(),
    plan: text('plan').notNull(),
    status: memberEntitlementStatus('status').notNull(),
    currentPeriodEnd: moment('current_period_end'),
    providerRef: text('provider_ref'),
    createdAt: moment('created_at').notNull().defaultNow(),
    updatedAt: moment('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('member_entitlement_member_id_idx').on(table.memberId),
    // El mismo evento del proveedor no crea dos filas; las concesiones manuales no lo tienen.
    uniqueIndex('member_entitlement_provider_ref_idx')
      .on(table.source, table.providerRef)
      .where(sql`${table.providerRef} is not null`),
  ],
)

// Los apoyos a Torre que dan Premium (src/lib/support): una fila por donación de Ko-fi que
// llega por webhook. Sin `member_id`, espera a que aparezca su cuenta: `payer_key` dice de quién es
// (el HMAC del correo), y sin él solo la da el panel. `ref` es el id del pago: el mismo aviso dos veces es una sola fila.
export const memberSupportPayment = pgTable(
  'member_support_payment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    source: memberEntitlementSource('source').notNull(),
    ref: text('ref').notNull(),
    memberId: text('member_id').references(() => member.id, { onDelete: 'cascade' }),
    payerKey: text('payer_key'),
    // El nombre que puso al pagar, para que el panel lo reconozca. Se borra al dar el Premium.
    payerName: text('payer_name'),
    amountCents: integer('amount_cents'),
    currency: text('currency'),
    // Los días de Premium que dio; vacío si aún no los dio o si fue antes de que dependieran del importe.
    days: integer('days'),
    paidAt: moment('paid_at').notNull(),
    // Cuándo se borra si nadie lo reclama.
    keepUntil: moment('keep_until').notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('member_support_payment_ref_idx').on(table.source, table.ref),
    index('member_support_payment_member_id_idx').on(table.memberId),
    // Los que esperan cuenta, por quién pagó.
    index('member_support_payment_waiting_idx')
      .on(table.source, table.payerKey)
      .where(sql`${table.memberId} is null`),
  ],
)

// Cómo se reconoce a un miembro cuando apoya: su código para el mensaje de Ko-fi.
export const memberSupportLink = pgTable('member_support_link', {
  memberId: text('member_id')
    .primaryKey()
    .references(() => member.id, { onDelete: 'cascade' }),
  code: text('code').notNull().unique(),
})

// La imagen que el miembro sube para su cuenta (S6): un WebP de 256px como mucho, sin
// metadatos. Vive en su propia tabla para que la sesión de Better Auth no cargue los bytes, y
// se borra con el miembro. `version` cambia con cada subida: va en la URL para que la caché
// del navegador pueda guardarla para siempre.
export const memberAvatar = pgTable('member_avatar', {
  memberId: text('member_id')
    .primaryKey()
    .references(() => member.id, { onDelete: 'cascade' }),
  image: bytes('image').notNull(),
  version: text('version').notNull(),
  updatedAt: moment('updated_at').notNull().defaultNow(),
})

// D-16 (S17, S20). Los comentarios de las guías de misión. `guide_id` es el id de la guía en
// `quest_guides` (sin clave ajena: esa tabla es de Payload); un comentario de una guía borrada
// no sale en ningún sitio. `status` es `published` u `hidden`; `hidden_by` dice quién lo ocultó
// (`reports`, tres reportes; `moderator`, el panel; `block`, su autor está bloqueado).
// `reports_cleared_at`: los reportes de antes ya los miró el panel («Está bien, dejarlo»).
export const memberComment = pgTable(
  'member_comment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    guideId: integer('guide_id').notNull(),
    body: text('body').notNull(),
    status: text('status').notNull().default('published'),
    hiddenBy: text('hidden_by'),
    createdAt: moment('created_at').notNull().defaultNow(),
    editedAt: moment('edited_at'),
    reportsClearedAt: moment('reports_cleared_at'),
  },
  (table) => [
    // La guía lee sus comentarios publicados, del más nuevo al más viejo.
    index('member_comment_guide_idx').on(table.guideId, table.status, table.createdAt),
    index('member_comment_member_id_idx').on(table.memberId),
  ],
)

// Un reporte por (comentario, miembro): el autor nunca sabe quién lo reportó.
export const memberCommentReport = pgTable(
  'member_comment_report',
  {
    commentId: uuid('comment_id')
      .notNull()
      .references(() => memberComment.id, { onDelete: 'cascade' }),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.commentId, table.reporterId] }),
    index('member_comment_report_reporter_idx').on(table.reporterId),
  ],
)

// Los miembros que el panel bloqueó: no comentan más. `blocked_by` es el id de la cuenta del
// panel (texto, sin clave ajena a `users`).
export const memberCommentBlock = pgTable('member_comment_block', {
  memberId: text('member_id')
    .primaryKey()
    .references(() => member.id, { onDelete: 'cascade' }),
  blockedBy: text('blocked_by'),
  createdAt: moment('created_at').notNull().defaultNow(),
})

// Los navegadores desde los que un miembro se registró o entró (devices.ts): un HMAC del id de
// la cookie `ta-device` y otro de la IP, nunca los valores. `signed_up` marca el navegador del
// registro; el límite de cuentas por dispositivo cuenta esas filas.
export const memberDevice = pgTable(
  'member_device',
  {
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    deviceHash: text('device_hash').notNull(),
    ipHash: text('ip_hash'),
    signedUp: boolean('signed_up').notNull().default(false),
    createdAt: moment('created_at').notNull().defaultNow(),
    lastSeenAt: moment('last_seen_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.deviceHash] }),
    index('member_device_device_idx').on(table.deviceHash, table.createdAt),
  ],
)

// Las cuentas que el panel bloqueó desde /admin/dispositivos (device-report.ts): no abren
// sesión. `blocked_by` es el id del usuario del panel (texto, sin clave ajena a `users`).
export const memberBlock = pgTable('member_block', {
  memberId: text('member_id')
    .primaryKey()
    .references(() => member.id, { onDelete: 'cascade' }),
  blockedBy: text('blocked_by'),
  createdAt: moment('created_at').notNull().defaultNow(),
})

// LOCK-4 (S21). Las sesiones que cerró el límite de dispositivos de la cuenta gratis
// (session-limit.ts), para que /entrar avise en el navegador que se quedó fuera. Guarda un
// SHA-256 del token, nunca el token. Cada recorte olvida los cierres de ese miembro con más de lo
// que dura una sesión (la cookie ya caducó) y borrar al miembro borra los suyos.
export const memberClosedSession = pgTable(
  'member_closed_session',
  {
    tokenHash: text('token_hash').primaryKey(),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    closedAt: moment('closed_at').notNull().defaultNow(),
  },
  (table) => [index('member_closed_session_member_idx').on(table.memberId, table.closedAt)],
)

// PREM-12. Las notas personales en los pasos de las guías, una por (miembro, guía de misión,
// paso): son de la cuenta y se ven con cualquier personaje. `step` es la clave `guia` (la nota de
// toda la guía) o el id del bloque de Payload del paso (24 hexadecimales), nunca su posición:
// reordenar la guía no mueve las notas. `guide_id` es el id de la guía de quest-guides (sin clave
// ajena: es de Payload, como en `member_comment`). `text` puede pasar de `NOTE_MAX`: las notas de
// varios personajes en el mismo paso se juntaron en una.
export const memberNote = pgTable(
  'member_note',
  {
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    guideId: integer('guide_id').notNull(),
    step: text('step').notNull(),
    text: text('text').notNull(),
    updatedAt: moment('updated_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.guideId, table.step] })],
)

// Las guías que un miembro guardó para leerlas sin conexión (PREM-14): una fila por (miembro,
// guía). La lista vive en la cuenta; cada dispositivo descarga su propia copia. `guide_id` es el
// id de la guía de Payload, sin clave ajena: una guía despublicada sigue en la lista.
export const memberSavedGuide = pgTable(
  'member_saved_guide',
  {
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    guideId: integer('guide_id').notNull(),
    savedAt: moment('saved_at').notNull().defaultNow(),
    // Cuándo abrió la guía por última vez: el aviso compara esta fecha con el `contentUpdatedAt`
    // de la guía (PREM-13).
    seenAt: moment('seen_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.guideId] }),
    index('member_saved_guide_member_idx').on(table.memberId, table.savedAt),
  ],
)

// Checklists en grupo (PREM-7). Un grupo es de un personaje (el del dueño) en una checklist:
// `checklist_id` es el id de la checklist de Payload (sin clave ajena, como `guide_id` de
// `member_note`). `invite_code` son 16 caracteres seguros para una URL y caduca en
// `invite_expires_at`; «Cambiar el enlace» pone otro código y otra fecha. Borrar la cuenta o el
// personaje del dueño borra el grupo.
export const memberGroup = pgTable(
  'member_group',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    checklistId: integer('checklist_id').notNull(),
    ownerMemberId: text('owner_member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    ownerProfileId: uuid('owner_profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    inviteCode: text('invite_code').notNull().unique(),
    inviteExpiresAt: moment('invite_expires_at').notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('member_group_owner_member_idx').on(table.ownerMemberId),
    index('member_group_owner_profile_idx').on(table.ownerProfileId),
  ],
)

// Quién está en cada grupo, el dueño incluido. `checklist_id` copia el del grupo para poder
// exigir con índices que un personaje esté en un solo grupo por checklist. Una cuenta entra a
// un grupo con un solo personaje (`group_id`, `member_id`). Borrar la cuenta o el personaje
// borra su fila; el tope de 8 por grupo lo hace cumplir `groups.ts`.
export const memberGroupMember = pgTable(
  'member_group_member',
  {
    groupId: uuid('group_id')
      .notNull()
      .references(() => memberGroup.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    checklistId: integer('checklist_id').notNull(),
    joinedAt: moment('joined_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.profileId] }),
    uniqueIndex('member_group_member_group_member_idx').on(table.groupId, table.memberId),
    uniqueIndex('member_group_member_profile_checklist_idx').on(table.profileId, table.checklistId),
    index('member_group_member_member_idx').on(table.memberId),
  ],
)

// UX-01: la importación del primer inicio de sesión se ofrece una vez por cuenta. Con fila, el
// miembro ya contestó el diálogo («Importar lo seleccionado» o «No importar») en algún aparato y
// ningún navegador vuelve a abrirlo solo. La migración pone una fila a cada cuenta que ya existía.
export const memberImportOffer = pgTable('member_import_offer', {
  memberId: text('member_id')
    .primaryKey()
    .references(() => member.id, { onDelete: 'cascade' }),
  answeredAt: moment('answered_at').notNull().defaultNow(),
})

// UX-02: cada importación de progreso es un lote. La primera vez que el lote cambia una fila de
// `member_progress`, se guarda cómo estaba antes (`prev_*`; sin fila, todo `null`) y con qué hora
// la dejó el lote (`new_at`). «Deshacer la importación» devuelve a su estado anterior las filas
// que siguen con esa hora; las que cambiaron después se quedan. Se pueden deshacer 30 días y después se borran.
export const memberProgressImport = pgTable(
  'member_progress_import',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    createdAt: moment('created_at').notNull().defaultNow(),
    undoneAt: moment('undone_at'),
  },
  (table) => [
    index('member_progress_import_member_idx').on(table.memberId, table.createdAt),
    index('member_progress_import_profile_idx').on(table.profileId),
  ],
)

export const memberProgressImportRow = pgTable(
  'member_progress_import_row',
  {
    importId: uuid('import_id')
      .notNull()
      .references(() => memberProgressImport.id, { onDelete: 'cascade' }),
    kind: memberProgressKind('kind').notNull(),
    key: text('key').notNull(),
    prevValue: jsonb('prev_value'),
    prevAt: bigint('prev_at', { mode: 'number' }),
    prevRemoved: boolean('prev_removed'),
    newAt: bigint('new_at', { mode: 'number' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.importId, table.kind, table.key] })],
)

// C1. El tablero de anuncios: gente que busca gente para una mazmorra, una misión o un paso
// (src/lib/board/). `target_kind` y `target_ref` dicen para qué (rules.ts, `Target`), y el anuncio
// sale en todo sitio que pida ese destino; `target_name` es su nombre al publicar, para cuando el
// paso ya no exista. `server` copia el del personaje: cambiarlo después no mueve el anuncio.
// `status` es `open` o `full` («grupo completo»). Con `hidden_by` no lo ve nadie más que el panel:
// `reports` (tres reportes), `moderator` (el panel) o `author` (lo borró su autor con un reporte sin
// mirar). Si el panel bloquea a su autor no se marca nada: deja de verse mientras esté en
// `member_comment_block`. No es otro `status` para que volver a mostrarlo no pierda si estaba completo. Caduca cuando pasa `expires_at`, sin ningún proceso.
export const memberPost = pgTable(
  'member_post',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    targetKind: text('target_kind').notNull(),
    targetRef: text('target_ref').notNull(),
    targetName: text('target_name').notNull(),
    server: text('server').notNull(),
    level: integer('level').notNull(),
    needed: integer('needed').notNull(),
    body: text('body').notNull(),
    status: text('status').notNull().default('open'),
    hiddenBy: text('hidden_by'),
    reportsClearedAt: moment('reports_cleared_at'),
    createdAt: moment('created_at').notNull().defaultNow(),
    expiresAt: moment('expires_at').notNull(),
  },
  (table) => [
    // Los anuncios de un sitio: sus destinos, en un servidor, que no hayan caducado.
    index('member_post_target_idx').on(
      table.targetKind,
      table.targetRef,
      table.server,
      table.expiresAt,
    ),
    index('member_post_member_id_idx').on(table.memberId),
    index('member_post_profile_idx').on(table.profileId),
    // El tablero entero y la limpieza de lo viejo.
    index('member_post_expires_at_idx').on(table.expiresAt),
  ],
)

// Quién está en la conversación de un anuncio: su autor y quien respondió, cada uno con el
// personaje con que escribe. Solo ellos la leen. `joined_at` es cuándo lo sumó el autor al grupo;
// sin fecha, escribe pero no cuenta entre los que van (el autor tampoco la lleva). `left_at` es
// cuándo lo quitó, la última vez; un bloqueo también libera la plaza, pero no lo apunta.
export const memberPostPerson = pgTable(
  'member_post_person',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => memberPost.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    joinedAt: moment('joined_at'),
    leftAt: moment('left_at'),
    lastReadAt: moment('last_read_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.memberId] }),
    index('member_post_person_member_id_idx').on(table.memberId),
    index('member_post_person_profile_idx').on(table.profileId),
  ],
)

// Los mensajes de la conversación. `hidden_by` es como en `member_post`, sin `author`.
export const memberPostMessage = pgTable(
  'member_post_message',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    postId: uuid('post_id')
      .notNull()
      .references(() => memberPost.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    hiddenBy: text('hidden_by'),
    reportsClearedAt: moment('reports_cleared_at'),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('member_post_message_post_idx').on(table.postId, table.createdAt),
    index('member_post_message_member_id_idx').on(table.memberId),
  ],
)

// Los reportes de un anuncio (`message_id` nulo) o de un mensaje suyo: uno por persona y cosa
// reportada. Quien lo recibe nunca sabe de quién es.
export const memberPostReport = pgTable(
  'member_post_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    postId: uuid('post_id')
      .notNull()
      .references(() => memberPost.id, { onDelete: 'cascade' }),
    messageId: uuid('message_id').references(() => memberPostMessage.id, { onDelete: 'cascade' }),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('member_post_report_post_idx')
      .on(table.postId, table.reporterId)
      .where(sql`${table.messageId} is null`),
    uniqueIndex('member_post_report_message_idx')
      .on(table.messageId, table.reporterId)
      .where(sql`${table.messageId} is not null`),
    index('member_post_report_reporter_idx').on(table.reporterId),
  ],
)

// A quién bloqueó cada miembro en el tablero (no confundir con `member_comment_block`, el bloqueo
// del panel). Vale para la cuenta entera, pero solo se nombra el personaje por el que se bloqueó
// (`profile_id`): los demás de esa persona no se descubren. Si ese personaje se borrara, el
// bloqueo sigue.
export const memberMute = pgTable(
  'member_mute',
  {
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    mutedId: text('muted_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id').references(() => memberProfile.id, { onDelete: 'set null' }),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.mutedId] }),
    index('member_mute_muted_id_idx').on(table.mutedId),
    index('member_mute_profile_idx').on(table.profileId),
  ],
)

// C2. El intercambio de almas (src/lib/trades/). Un personaje con fila aquí ofrece sus repetidas a
// los de su servidor. No hay copia de la lista: sale de los contadores de `member_progress`, así que
// nunca se queda vieja. Sin Premium, o sin entrar en 14 días, deja de verse y la fila se queda.
export const memberTradeList = pgTable('member_trade_list', {
  profileId: uuid('profile_id')
    .primaryKey()
    .references(() => memberProfile.id, { onDelete: 'cascade' }),
  listedAt: moment('listed_at').notNull().defaultNow(),
})

// Las repetidas que un personaje se guarda: cuántas de cada alma no ofrece. `monster_id` es el id de
// DofusDB, como la clave de un alma en `member_progress`.
export const memberTradeHold = pgTable(
  'member_trade_hold',
  {
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    monsterId: integer('monster_id').notNull(),
    quantity: integer('quantity').notNull(),
  },
  (table) => [primaryKey({ columns: [table.profileId, table.monsterId] })],
)

// Un intercambio entre dos personajes: `from` hizo la primera oferta. `status` es un `TradeStatus` y
// `turn` (`from` o `to`) dice a quién le toca contestar mientras está `open`. `round` es la oferta que
// vale: sus almas están en `member_trade_item`. Caduca cuando pasa `expires_at`, sin ningún proceso
// (`tradeState` en rules.ts); `closed_at` es cuándo lo cerró alguien. `server` copia el de los dos.
export const memberTrade = pgTable(
  'member_trade',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    server: text('server').notNull(),
    fromMemberId: text('from_member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    fromProfileId: uuid('from_profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    toMemberId: text('to_member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    toProfileId: uuid('to_profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    status: text('status').$type<TradeStatus>().notNull().default('open'),
    turn: text('turn').$type<TradeSide>().notNull().default('to'),
    round: integer('round').notNull().default(1),
    fromConfirmedAt: moment('from_confirmed_at'),
    toConfirmedAt: moment('to_confirmed_at'),
    fromReadAt: moment('from_read_at'),
    toReadAt: moment('to_read_at'),
    createdAt: moment('created_at').notNull().defaultNow(),
    expiresAt: moment('expires_at').notNull(),
    closedAt: moment('closed_at'),
  },
  (table) => [
    // Un solo intercambio en marcha entre dos personajes, lo empiece quien lo empiece. Uno caducado
    // sigue `open` aquí: quien abre otro lo cierra antes.
    uniqueIndex('member_trade_pair_idx')
      .on(
        sql`least(${table.fromProfileId}, ${table.toProfileId})`,
        sql`greatest(${table.fromProfileId}, ${table.toProfileId})`,
      )
      .where(sql`${table.status} in ('open', 'accepted')`),
    index('member_trade_from_member_idx').on(table.fromMemberId),
    index('member_trade_to_member_idx').on(table.toMemberId),
    index('member_trade_from_profile_idx').on(table.fromProfileId),
    index('member_trade_to_profile_idx').on(table.toProfileId),
    // La limpieza de lo viejo.
    index('member_trade_over_idx').on(sql`coalesce(${table.closedAt}, ${table.expiresAt})`),
  ],
)

// Lo que da cada lado en cada ronda. Las rondas anteriores se quedan: lo que cambió entre dos se
// calcula comparándolas.
export const memberTradeItem = pgTable(
  'member_trade_item',
  {
    tradeId: uuid('trade_id')
      .notNull()
      .references(() => memberTrade.id, { onDelete: 'cascade' }),
    round: integer('round').notNull(),
    side: text('side').$type<TradeSide>().notNull(),
    monsterId: integer('monster_id').notNull(),
    quantity: integer('quantity').notNull(),
  },
  (table) => [primaryKey({ columns: [table.tradeId, table.round, table.side, table.monsterId] })],
)

// La conversación de un intercambio: los mensajes (`kind` `message`) y cada paso (`offer`, `counter`,
// `accept`…), en la ronda en que pasaron. `body` es el mensaje, o el que acompaña a una oferta.
// `hidden_by`: `moderator` si lo ocultó el panel.
export const memberTradeEvent = pgTable(
  'member_trade_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tradeId: uuid('trade_id')
      .notNull()
      .references(() => memberTrade.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    round: integer('round').notNull(),
    body: text('body'),
    hiddenBy: text('hidden_by'),
    createdAt: moment('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('member_trade_event_trade_idx').on(table.tradeId, table.createdAt),
    index('member_trade_event_member_idx').on(table.memberId),
  ],
)

// Los reportes de la otra persona (`event_id` nulo) o de un mensaje suyo: uno por persona y cosa
// reportada. Quien lo recibe nunca sabe de quién es. `reviewed_at`: el panel ya lo miró.
export const memberTradeReport = pgTable(
  'member_trade_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tradeId: uuid('trade_id')
      .notNull()
      .references(() => memberTrade.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id').references(() => memberTradeEvent.id, { onDelete: 'cascade' }),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    createdAt: moment('created_at').notNull().defaultNow(),
    reviewedAt: moment('reviewed_at'),
  },
  (table) => [
    uniqueIndex('member_trade_report_trade_idx')
      .on(table.tradeId, table.reporterId)
      .where(sql`${table.eventId} is null`),
    uniqueIndex('member_trade_report_event_idx')
      .on(table.eventId, table.reporterId)
      .where(sql`${table.eventId} is not null`),
    index('member_trade_report_reporter_idx').on(table.reporterId),
    // Lo que espera al panel, que se busca por su intercambio en cada limpieza.
    index('member_trade_report_pending_idx')
      .on(table.tradeId)
      .where(sql`${table.reviewedAt} is null`),
  ],
)

// Lo que cambió en el contador de cada alma cuando alguien confirmó, siempre en su propio personaje,
// para poder deshacerlo (`undone_at`). Se va con el intercambio.
export const memberTradeChange = pgTable(
  'member_trade_change',
  {
    tradeId: uuid('trade_id')
      .notNull()
      .references(() => memberTrade.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => memberProfile.id, { onDelete: 'cascade' }),
    monsterId: integer('monster_id').notNull(),
    before: integer('before').notNull(),
    after: integer('after').notNull(),
    undoneAt: moment('undone_at'),
  },
  (table) => [
    primaryKey({ columns: [table.tradeId, table.profileId, table.monsterId] }),
    index('member_trade_change_profile_idx').on(table.profileId),
  ],
)

// El reto del día de «Juegos» (src/lib/games/challenge.ts): una partida por miembro, juego y día.
// `day` es el día de Madrid; `round`, cuántas rondas contestó; `misses`, los nombres fallados en la
// que está. `open` dice si esa ronda ya se le enseñó, y `moved_at`, cuándo se le enseñó o cuándo
// contestó la anterior. La clasificación del mes es la suma de `points` (ladder.ts).
export const memberGame = pgTable(
  'member_game',
  {
    memberId: text('member_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    game: text('game').notNull(),
    day: date('day', { mode: 'string' }).notNull(),
    round: integer('round').notNull().default(0),
    misses: integer('misses').notNull().default(0),
    points: integer('points').notNull().default(0),
    open: boolean('open').notNull().default(true),
    movedAt: moment('moved_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.game, table.day] }),
    index('member_game_day_idx').on(table.day),
  ],
)

/** Las tablas de miembros por nombre de tabla, como las guarda Payload en `schema.tables`. */
export const memberTables = {
  member,
  member_session: memberSession,
  member_account: memberAccount,
  member_verification: memberVerification,
  member_rate_limit: memberRateLimit,
  member_profile: memberProfile,
  member_progress: memberProgress,
  member_entitlement: memberEntitlement,
  member_support_payment: memberSupportPayment,
  member_support_link: memberSupportLink,
  member_avatar: memberAvatar,
  member_comment: memberComment,
  member_comment_report: memberCommentReport,
  member_comment_block: memberCommentBlock,
  member_device: memberDevice,
  member_block: memberBlock,
  member_closed_session: memberClosedSession,
  member_note: memberNote,
  member_saved_guide: memberSavedGuide,
  member_group: memberGroup,
  member_group_member: memberGroupMember,
  member_import_offer: memberImportOffer,
  member_progress_import: memberProgressImport,
  member_progress_import_row: memberProgressImportRow,
  member_post: memberPost,
  member_post_person: memberPostPerson,
  member_post_message: memberPostMessage,
  member_post_report: memberPostReport,
  member_mute: memberMute,
  member_trade_list: memberTradeList,
  member_trade_hold: memberTradeHold,
  member_trade: memberTrade,
  member_trade_item: memberTradeItem,
  member_trade_event: memberTradeEvent,
  member_trade_report: memberTradeReport,
  member_trade_change: memberTradeChange,
  member_game: memberGame,
}

/** Los enums de Postgres de esas tablas, por nombre, como los guarda Payload en `schema.enums`. */
export const memberEnums = {
  member_progress_kind: memberProgressKind,
  member_entitlement_source: memberEntitlementSource,
  member_entitlement_status: memberEntitlementStatus,
}

type SchemaLike = { tables: Record<string, unknown>; enums?: Record<string, unknown> }
type SchemaInitArgs<Schema extends SchemaLike> = { schema: Schema }

/** Hook `afterSchemaInit` del adaptador de Postgres: añade las tablas de miembros. */
export function withMemberTables<Schema extends SchemaLike>({
  schema,
}: SchemaInitArgs<Schema>): Schema {
  return {
    ...schema,
    tables: { ...schema.tables, ...memberTables },
    enums: { ...schema.enums, ...memberEnums },
  }
}
