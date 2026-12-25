// Las claves que Google y Discord dan al entrar se guardan cifradas. Better Auth cifra al guardar la
// de acceso y la de renovación (`account.encryptOAuthTokens`), pero deja en claro la ficha (`id_token`,
// con el nombre y el correo) y las filas de antes: de eso se ocupa este módulo, con la misma clave
// (BETTER_AUTH_SECRET) y el mismo formato. Entrar no lee nunca lo guardado: la cuenta se busca por
// el proveedor y su número.
import { createHash } from 'node:crypto'

import { and, eq, isNull, or, sql, type AnyColumn, type SQL } from '@payloadcms/db-postgres/drizzle'
import type { AuthContext } from 'better-auth'
import { symmetricEncrypt } from 'better-auth/crypto'

import { memberAccount } from './schema'
import type { Drizzle } from './viewer'

/** Con lo que cifra Better Auth: el secreto, o la lista de secretos si algún día se rota. */
export type TokenKey = AuthContext['secretConfig']

const TOKENS = ['accessToken', 'refreshToken', 'idToken'] as const
const BATCH = 200

/** Cómo distingue Better Auth lo ya cifrado (oauth2/utils.mjs, `isLikelyEncrypted`). */
const SEALED = '^(\\$ba\\$.*|([0-9a-fA-F]{2})+)$'
const isSealed = (token: string) => new RegExp(SEALED).test(token)

async function seal(token: string, key: TokenKey): Promise<string> {
  return token === '' || isSealed(token) ? token : symmetricEncrypt({ key, data: token })
}

/** El gancho de Better Auth al guardar una cuenta: la ficha también va cifrada. */
export async function withSealedIdToken<Account extends { idToken?: string | null }>(
  account: Account,
  key: TokenKey | undefined,
): Promise<{ data: Account } | undefined> {
  if (!key || !account.idToken) return undefined
  return { data: { ...account, idToken: await seal(account.idToken, key) } }
}

/**
 * Que la columna siga como se leyó, comparando su SHA-256: una consulta que falla lleva sus valores
 * en el error, que acaba en Sentry.
 */
const isStill = (column: AnyColumn, token: string): SQL =>
  sql`encode(sha256(convert_to(${column}, 'UTF8')), 'hex') = ${createHash('sha256').update(token).digest('hex')}`

/**
 * Cifra lo que quede en claro, sin cambiar su valor. Cada fila se guarda solo si sigue como se
 * leyó: si su dueño entra a la vez, gana lo que acaba de guardar la entrada, que ya va cifrado.
 */
export async function sealStoredTokens(db: Drizzle, key: TokenKey): Promise<void> {
  const inClear = or(
    ...TOKENS.map((name) => {
      const column = memberAccount[name]
      return sql`(${column} <> '' and ${column} !~ ${SEALED})`
    }),
  )
  for (;;) {
    const rows = await db
      .select({
        id: memberAccount.id,
        accessToken: memberAccount.accessToken,
        refreshToken: memberAccount.refreshToken,
        idToken: memberAccount.idToken,
      })
      .from(memberAccount)
      .where(inClear)
      .limit(BATCH)
    for (const row of rows) {
      const sealed: Partial<Record<(typeof TOKENS)[number], string>> = {}
      const same: SQL[] = []
      for (const name of TOKENS) {
        const token = row[name]
        same.push(
          token === null ? isNull(memberAccount[name]) : isStill(memberAccount[name], token),
        )
        if (token) sealed[name] = await seal(token, key)
      }
      await db
        .update(memberAccount)
        .set(sealed)
        .where(and(eq(memberAccount.id, row.id), ...same))
    }
    if (rows.length < BATCH) return
  }
}
