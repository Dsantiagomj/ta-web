import { randomInt, randomUUID } from 'node:crypto'
import { inspect } from 'node:util'

import { and, eq, sql, type SQL } from '@payloadcms/db-postgres/drizzle'
import { symmetricDecrypt } from 'better-auth/crypto'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { MEMBER_SESSION_COOKIE, settleMemberBackgroundTasks } from '@/lib/members/auth'
import { sealStoredTokens } from '@/lib/members/oauth-tokens'
import { member, memberAccount } from '@/lib/members/schema'

import {
  ORIGIN,
  SECRET,
  authFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  oauthCallback,
  recordEmails,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException,
}))

// Las claves que Google y Discord dan al entrar se guardan cifradas con BETTER_AUTH_SECRET. Las
// de antes, en claro, se cifran en la siguiente entrada de cualquiera, y entrar no depende nunca
// de lo guardado: el miembro vuelve a la misma cuenta con ellas en claro o cifradas.
const HOUR = 60 * 60_000
const PROVIDERS = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
  DISCORD_CLIENT_ID: 'discord-id',
  DISCORD_CLIENT_SECRET: 'discord-secret',
}
type Provider = 'google' | 'discord'
type Tokens = {
  accessToken: string | null
  refreshToken: string | null
  idToken: string | null
}

let payload: Payload
let network: ReturnType<typeof fakeNetwork>
let mail: ReturnType<typeof recordEmails>
let clock = Date.now()

const db = () => payload.db.drizzle
const newAuth = () => authFor(payload, PROVIDERS, { now: () => new Date(clock) })

beforeAll(async () => {
  payload = await startPayload()
})
beforeEach(() => {
  network = fakeNetwork()
  mail = recordEmails()
  captureException.mockClear()
})
afterEach(() => {
  mail.stop()
  network.restore()
})
afterAll(async () => {
  await payload.destroy()
})

const profile = (email = freshEmail()) => ({
  id: String(randomInt(1, 2 ** 31) * 1_000_003 + randomInt(1_000_000)),
  email,
  verified: true,
})

async function accountOf(email: string, provider: Provider) {
  const [row] = await db()
    .select({
      id: memberAccount.id,
      userId: memberAccount.userId,
      accessToken: memberAccount.accessToken,
      refreshToken: memberAccount.refreshToken,
      idToken: memberAccount.idToken,
      updatedAt: memberAccount.updatedAt,
    })
    .from(memberAccount)
    .innerJoin(member, eq(member.id, memberAccount.userId))
    .where(and(eq(member.email, email), eq(memberAccount.providerId, provider)))
  return row!
}

/** Deja la cuenta como las de antes: con las claves en claro. */
const store = (id: string, tokens: Tokens) =>
  db().update(memberAccount).set(tokens).where(eq(memberAccount.id, id))

const plainTokens = (): Tokens => ({
  accessToken: `ya29.${randomUUID()}`,
  refreshToken: `1//${randomUUID()}`,
  idToken: `cabecera.${randomUUID()}.firma`,
})

const open = (token: string | null) =>
  token === null ? null : symmetricDecrypt({ key: SECRET, data: token })
const openAll = async (tokens: Tokens): Promise<Tokens> => ({
  accessToken: await open(tokens.accessToken),
  refreshToken: await open(tokens.refreshToken),
  idToken: await open(tokens.idToken),
})

async function enter(
  auth: ReturnType<typeof newAuth>,
  provider: Provider,
  who: ReturnType<typeof profile>,
) {
  const response = await oauthCallback(auth, network, provider, who)
  await settleMemberBackgroundTasks()
  return cookieFrom(response, MEMBER_SESSION_COOKIE)
}

describe('al entrar', () => {
  it('con Google, las claves quedan cifradas, también la ficha con su nombre y su correo', async () => {
    const who = profile()
    expect(await enter(newAuth(), 'google', who)).toBeDefined()

    const saved = await accountOf(who.email, 'google')
    expect(saved.accessToken).not.toContain('google-access-token')
    expect(saved.idToken).not.toContain('.')
    expect(await open(saved.accessToken)).toBe('google-access-token')
    const claims = (await open(saved.idToken))!.split('.')[1]!
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({
      email: who.email,
    })
  })

  it('con Discord, que no da ficha, la clave queda cifrada', async () => {
    const who = profile()
    expect(await enter(newAuth(), 'discord', who)).toBeDefined()

    const saved = await accountOf(who.email, 'discord')
    expect(saved.accessToken).toMatch(/^[0-9a-f]+$/)
    expect(await open(saved.accessToken)).toMatch(/^[0-9a-f-]{36}$/)
    expect(saved.idToken).toBeNull()
  })

  it.each(['google', 'discord'] as const)(
    'quien ya tenía sus claves de %s en claro vuelve a su cuenta, y quedan cifradas',
    async (provider) => {
      const who = profile()
      await enter(newAuth(), provider, who)
      const before = await accountOf(who.email, provider)
      const old = plainTokens()
      await store(before.id, old)

      expect(await enter(newAuth(), provider, who)).toBeDefined()

      const after = await accountOf(who.email, provider)
      expect(after).toMatchObject({ id: before.id, userId: before.userId })
      for (const token of [after.accessToken, after.refreshToken, after.idToken]) {
        expect(token).toMatch(/^[0-9a-f]+$/)
      }
      expect(await open(after.accessToken)).not.toBe(old.accessToken)
      expect(await open(after.refreshToken)).toBe(old.refreshToken)
    },
  )
})

describe('las que ya estaban guardadas en claro', () => {
  async function withPlainTokens(tokens = plainTokens()) {
    const who = profile()
    await enter(newAuth(), 'google', who)
    const { id } = await accountOf(who.email, 'google')
    await store(id, tokens)
    return { who, tokens, saved: await accountOf(who.email, 'google') }
  }

  it('se cifran cuando entra cualquiera, sin cambiar su valor, y su dueño sigue entrando', async () => {
    const { who, tokens, saved } = await withPlainTokens()

    await enter(newAuth(), 'discord', profile())

    const sealed = await accountOf(who.email, 'google')
    expect(sealed.accessToken).not.toBe(tokens.accessToken)
    expect(await openAll(sealed)).toEqual(tokens)
    expect(sealed.updatedAt).toEqual(saved.updatedAt)
    expect(await enter(newAuth(), 'google', who)).toBeDefined()
    expect((await accountOf(who.email, 'google')).userId).toBe(saved.userId)
  })

  it('la que falta sigue faltando, y la que ya estaba cifrada no se cifra dos veces', async () => {
    const { who, tokens } = await withPlainTokens({ ...plainTokens(), refreshToken: null })
    await enter(newAuth(), 'discord', profile())
    const once = await accountOf(who.email, 'google')
    expect(await openAll(once)).toEqual(tokens)

    await enter(newAuth(), 'discord', profile())

    expect(await accountOf(who.email, 'google')).toEqual(once)
  })

  it('si su dueño entra a la vez, queda lo que guardó la entrada', async () => {
    const { who, saved } = await withPlainTokens()
    const newer = { accessToken: 'ab12', refreshToken: 'cd34', idToken: 'ef56' }
    const racing = new Proxy(db(), {
      get(target, key) {
        const value = Reflect.get(target, key) as unknown
        if (key !== 'update') {
          return typeof value === 'function' ? (value as () => unknown).bind(target) : value
        }
        return (table: typeof memberAccount) => ({
          set: (values: Partial<Tokens>) => ({
            where: async (condition: SQL) => {
              await store(saved.id, newer)
              return target.update(table).set(values).where(condition)
            },
          }),
        })
      },
    })

    await sealStoredTokens(racing, SECRET)

    expect(await accountOf(who.email, 'google')).toMatchObject(newer)
  })

  it('si guardar falla, se entra igual y lo que llega a Sentry no lleva ninguna clave', async () => {
    const { who, tokens, saved } = await withPlainTokens()
    await db().execute(
      sql.raw(`create or replace function sin_cambios() returns trigger language plpgsql as
        $$ begin if new.id = '${saved.id}' then raise exception 'no se puede'; end if; return new; end $$`),
    )
    await db().execute(
      sql.raw(`create or replace trigger sin_cambios before update on member_account
        for each row execute function sin_cambios()`),
    )
    try {
      expect(await enter(newAuth(), 'discord', profile())).toBeDefined()
    } finally {
      await db().execute(sql.raw('drop function sin_cambios() cascade'))
    }

    expect(captureException).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
      tags: { operation: 'oauth-tokens-seal' },
    })
    const sent = inspect(captureException.mock.calls, { depth: 10, maxStringLength: null })
    for (const token of Object.values(tokens)) expect(sent).not.toContain(token)
    expect(await accountOf(who.email, 'google')).toMatchObject(tokens)
  })

  it('como mucho una vez por hora', async () => {
    const auth = newAuth()
    await enter(auth, 'discord', profile())
    const { who, tokens } = await withPlainTokens()

    clock += HOUR - 1
    await enter(auth, 'discord', profile())
    expect(await accountOf(who.email, 'google')).toMatchObject(tokens)

    clock += 1
    await enter(auth, 'discord', profile())
    expect(await openAll(await accountOf(who.email, 'google'))).toEqual(tokens)
  })
})

describe('las rutas de Better Auth que devuelven esas claves', () => {
  it.each([
    ['POST', '/get-access-token'],
    ['POST', '/refresh-token'],
    ['GET', '/account-info'],
  ])('%s %s no existe: el sitio no la usa', async (method, path) => {
    const auth = newAuth()
    const who = profile()
    const cookie = await enter(auth, 'google', who)
    const { id } = await accountOf(who.email, 'google')
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth${path}${method === 'GET' ? `?accountId=${id}` : ''}`, {
        method,
        headers: {
          origin: ORIGIN,
          'content-type': 'application/json',
          cookie: `${MEMBER_SESSION_COOKIE}=${cookie}`,
        },
        ...(method === 'POST' && { body: JSON.stringify({ accountId: id }) }),
      }),
    )
    expect(response.status).toBe(404)
  })
})
