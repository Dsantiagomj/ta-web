// Tablas de las cuentas de miembros (Better Auth). Viven fuera de las colecciones de
// Payload, con prefijo `member` para no chocar con `users` (las cuentas del panel). Las
// claves de cada tabla son los nombres de campo de Better Auth; las columnas van en
// snake_case. Payload las recibe en `afterSchemaInit` (ver `withMemberTables`), así que el
// push de desarrollo y `pnpm migrate:create` las conocen y no proponen borrarlas.
import { sql } from '@payloadcms/db-postgres/drizzle'
import {
  bigint,
  boolean,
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

const moment = (name: string) => timestamp(name, { withTimezone: true, precision: 3 })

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

/** Qué guarda cada entrada de progreso; la clave es un id de DofusDB o el UUID de un paso. */
export const MEMBER_PROGRESS_KINDS = ['quest', 'step', 'prereq', 'owned', 'soul'] as const
export const memberProgressKind = pgEnum('member_progress_kind', MEMBER_PROGRESS_KINDS)

// PROG-2. El progreso es por perfil: todo miembro tiene uno por defecto (lo crea el hook de
// auth.ts) y D-14 solo sube el límite de perfiles. `breed_id` es la clase opcional del
// personaje: el id de raza de DofusDB.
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
  (table) => [primaryKey({ columns: [table.profileId, table.kind, table.key] })],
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
}

/** Los enums de Postgres de esas tablas, por nombre, como los guarda Payload en `schema.enums`. */
export const memberEnums = {
  member_progress_kind: memberProgressKind,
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
